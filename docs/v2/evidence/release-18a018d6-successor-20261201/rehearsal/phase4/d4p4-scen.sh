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
#   4. D4 AMENDED (2 Dec 2026): the candidate is now CAND = a21eeb05c18f9885bb7fc7605e056a92201f23de (release id prefix a21eeb05c18f-);
#      the superseded 18a018d6 is refused everywhere a candidate id was accepted. p4-script-negatives' whole-script run therefore uses
#      NEW_ID a21eeb05c18f-d4P4Fixture (was 18a018d6c086-d4P4Fixture; P4's NEW_ID pattern now requires a21eeb05c18f-); nothing else in
#      the earlier scenarios changed. The image now also carries git and tzdata (d4p4-host.sh), so Australia/Melbourne reads AEDT/AEST
#      and p4-script-negatives takes its tz-database-present branch. NEW scenarios op-pending, op-p1-gate and op-rollback-drift drive
#      the SHIPPED r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh, r1-rawhead.sh and r1-rollback.sh as arm in the operator's form
#      (`bash -s -- ARGS < script`) on a container whose hostname is afldb-prod. They share the helper section "D4 amended" (op_fixture:
#      /home/arm/projects/afldb and a NODE LOGGING SHIM at arm's real node path that appends `NODE-CALL <argv>` to /srv/op-node.log and
#      execs /usr/local/bin/node, so every node call a script makes is recorded; op_clone: a clone AS arm of the git bundle
#      /root/p4/rehearse.bundle, shipped by d4p4-host.sh to op-* scenarios only).
#   6. ASTRA R1 (2 Dec 2026, Astra's review of afe99c12): two NEW scenarios and a small helper block (fx_check, p2case, p2_clean_old; constants
#      OPP2, OPP2R2, OPNR, P4F, OPBAN) after p1case. op-p2-fetch (MED 1: the whole shipped r1-p2-ff.sh, fixture-dated, inside an ACTIVE r12
#      hold: an unavailable remote STOPs with `STOP git fetch origin failed` and changes nothing; TEETH: the previous bytes r1-p2-ff-r2.sh
#      (59a39c200f6e2f0909dc23ac2a845af12eecf8e9, sent by d4p4-run.sh) ignore the failed fetch and print `origin/main = PREP` from the cached
#      ref; success control with origin = the bundle). p4-sitting-date (R2-008: the whole shipped r1-p4-gate-promote.sh with only its two
#      literals dated: cutoff tomorrow and yesterday STOP on the sitting date before the checkout check and the lease; cutoff today passes
#      the date gate). p4-script-negatives and every earlier scenario are unchanged.
#   7. DATED PACKET, LITERAL-AGNOSTIC (2 Dec 2026): every scenario that depends on the shipped literals (SITTING_DATE in P1, P2, P3 and r1-rawhead.sh;
#      CUTOFF_LOCAL and RESTART_BY_LOCAL in P4) now READS them from the sent bytes (lit_state) and takes one of two branches. The PENDING branch is the
#      earlier behaviour, assertion for assertion. The DATED branch (SITTING_DATE a YYYY-MM-DD, CUTOFF_LOCAL = "<date> HH:MM", RESTART_BY_LOCAL =
#      "<date> HH:MM" 300 s later; shape asserted, times read from the literals: delta review D-001) asserts, on the REAL clock (today is never the sitting date; asserted), that the SHIPPED scripts STOP with
#      `STOP today is <today> (Australia/Melbourne), not the approved sitting date <SL>` before any lease, node call or git call, and writes nothing
#      under /home/arm. op-pending is renamed op-date-gate (both branches). Every fixture-dated copy (op-p1-gate, op-p2-fetch, p4-sitting-date) is now
#      made by a sed that re-dates ANY literal (='[^']*'), so the copies work whatever the shipped literal is.
#   8. CAND5 RE-PIN (8 Dec 2026; owner decision D-R1; items above are history): OPCAND = 24a21815706dbff29991bb2bdd32cab253f498db, NEW_ID 3439bb3f3c5e-d4P4Fixture,
#      NEWR 24a21815706d-d4RbFixture; OPPREP = the bundle main 9b4931dd; the stale PREP is the previous main d28d7160 (was 1175f212).
#      lease-preamble adds r1-m119-migrate.sh (five leased scripts). P4 now reads the migration 119 state after its lease and before its
#      cutoff check, so the DATED branch of op-p4-clock (a permitted instant reaching '== R1 P4 host-gate') needs a 119-state fixture
#      before a dated run: NOT done in this re-pin (the packet is UNDATED; only the PENDING branch runs).
#      Two NEW scenarios, op-clock and op-p4-clock (their names start with op-, so d4p4-host.sh ships them the bundle), use a FAKE CLOCK: a date SHIM
#      (/srv/clock/date, written here, PATH-first for the script under test only, never part of the packet): called without -d/--date/-r/-f/-s it
#      runs `/usr/bin/date -d "@<FAKE_NOW_MS as seconds.millis>" <same args>`, otherwise it execs the real date unchanged (no libfaketime on DEV).
#      The shim is proved effective (a control call reads the fake instant) and, without it on PATH, the same call reads the real clock. With the clock
#      at the sitting date the SHIPPED P1, P2, P3 and rawhead (baseline) pass the date gate and reach their next gate; one day earlier and one day later
#      they STOP; the midnight edges are tested to the millisecond; P2 fast-forwards to exactly CAND with the matching PREP and STOPs `unexpected remote
#      drift` with the stale one; the SHIPPED P4 is run at CU - 1 ms and CU (permitted: reaches its host-gate step) and at CU + 1 ms and
#      CU + 60 s (STOP past the promotion cutoff, links unchanged). In the PENDING branch the two scenarios only prove the shim and that a fake clock
#      cannot open the PENDING gate. Rawhead CHECK mode has no real-date gate (it reads the literal only for the baseline file name): the dated branch
#      records that instead of expecting a date STOP (finding W1-001).
#   9. CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b; items above are history): OPCAND = 3439bb3f3c5ebb369deb05b47315a0f8be7c8310, OPBLOB = f5518391 (its
#      deploy/release.mjs; CAND5's was 7b192a9a), NEW_ID 3439bb3f3c5e-d4P4Fixture, NEWR 3439bb3f3c5e-d4RbFixture. OPPREP is no longer a literal: it is READ from
#      the header of the shipped bundle (refs/heads/main), which d4p4-run.sh builds with main = <REV> itself (the tested commit: it contains the packet scripts, so
#      SHA256SUMS at that ref IS the staged manifest, and it descends from CAND-M; review F-006). The stale PREP is still the previous main d28d7160 (an ancestor of
#      <REV>). New rollback behaviour (links prints the restart instruction, then ROLLBACK LEDGER PASS or CHECK FAIL exit 3 and the D-R5 line): rb_check below
#      records them; in this container the host gate normally refuses the rollback first (links unchanged), so the ledger-line negatives are rehearse-d4.sh section H2.
#  10. WHOLE-SECOND CLOCK (28 Dec 2026, cycle c1228): promote-checks asserts `waited-s=0`. The tool computes waited-s as a difference of bash's $SECONDS, which
#      changes at every whole second of the clock, so a release typed just before a whole second prints 1 although nothing was waited for (emulated run of
#      26 Dec: FAIL, with no RELEASING line). The harness now types that release just after a whole second (early_in_second). The assertion is unchanged, and a
#      stricter one is added: no RELEASING line, which the tool prints whenever anything at all holds the lease.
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
early_in_second() { local f; while :; do f=$((10#${EPOCHREALTIME#*.})); [ $f -ge 20000 ] && [ $f -lt 100000 ] && return; done; }   # 20 to 100 ms after a whole second (time(2) may lag a tick)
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

# ------------------------------------------------------------------ D4 amended (2 Dec 2026): the SHIPPED operator scripts, run as the operator runs them
# The scripts are the bytes sent from git (r1-*.sh in /root/p4), run as arm in the operator's form `bash -s -- ARGS < script` (copied to
# /srv, mode 0644, because /root/p4 is root-only). arm's real node path holds a LOGGING SHIM: it appends `NODE-CALL <argv>` to
# /srv/op-node.log (pre-created 0666) and execs /usr/local/bin/node, so a "zero node calls" assertion is not blind (op_fixture proves
# the shim logs, then truncates the log). The release fixtures below are built with /usr/local/bin/node directly, never through the shim.
OPLOG=/srv/op-node.log; OPNODE=/home/arm/.nvm/versions/node/v22.23.2/bin/node; OPCHK=/home/arm/projects/afldb; OPROOT=/home/arm/afldb-releases
OPBUN=/srv/rehearse.bundle; OPFIX=/srv/op-p1-fixture.sh; OPRB=/srv/op-rollback.sh
OPPREP=$(sed -n -e '/^$/q' -e 's/^\([0-9a-f]\{40\}\) refs\/heads\/main$/\1/p' $IN/rehearse.bundle 2> /dev/null | head -n 1)   # CAND-M re-pin: main of the shipped bundle (= <REV>, d4p4-run.sh); empty for the scenarios that are not shipped the bundle (they never use it)
OPCAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; OPSUPC=18a018d6c0862f4bf4c24e3f352ece3607bfff65
OPOLD=17822b29e6de2b6248cd7ada4221800fd81e0003; OPSERVE=7d92042fd11010eaa20966e2f49ae7a93e286568; OPBLOB=f5518391a825a7a882cdece3e772c9aa634e8cd0
OLDR=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; NEWR=3439bb3f3c5e-d4RbFixture; PREVR=c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC
gc() { asarm git -C $OPCHK "$@"; }   # git in the operator's checkout, as arm
op_fixture() { # /home/arm/projects/afldb (empty, arm's) and the node logging shim at arm's real node path; the log is empty afterwards
  asarm /usr/bin/bash -c "mkdir -p $(dirname $OPNODE) $OPCHK" || { echo "STOP op fixture dirs"; exit 1; }
  : > $OPLOG && chmod 0666 $OPLOG || { echo "STOP op log"; exit 1; }
  cat > $OPNODE << 'SHIM'
#!/bin/bash
printf 'NODE-CALL %s\n' "$*" >> /srv/op-node.log
exec /usr/local/bin/node "$@"
SHIM
  chown arm:arm $OPNODE && chmod 0755 $OPNODE || { echo "STOP op shim"; exit 1; }
  L FIXTURE "node shim $OPNODE ($(stat -c '%U:%G %a' $OPNODE)) logs to $OPLOG ($(stat -c '%a' $OPLOG)); checkout dir $OPCHK ($(stat -c '%U' $OPCHK)); hostname $(hostname)"
  local o; o=$(asarm $OPNODE -v 2>&1); [[ $o =~ ^v22\. ]] && [ "$(cat $OPLOG)" = "NODE-CALL -v" ]; need "the node shim runs the real node ($o) and logs the call (the zero-call checks below are not blind)" $?
  : > $OPLOG
}
op_clone() { # the git bundle cloned AS arm into $OPCHK: main = PREP, and CAND, 18a018d6, OLD and SERVE are present
  [ -s $IN/rehearse.bundle ] || { echo "STOP $IN/rehearse.bundle is absent (d4p4-host.sh ships it to op-* scenarios only)"; exit 1; }
  install -m 0644 $IN/rehearse.bundle $OPBUN || { echo "STOP op bundle"; exit 1; }
  run both asarm git clone -q -b main $OPBUN $OPCHK
  [ $RC = 0 ] && [ "$(gc rev-parse HEAD)" = $OPPREP ] && [ "$(stat -c %U $OPCHK/.git)" = arm ]; need "the bundle cloned as arm: main = PREP ${OPPREP:0:8}, .git owned by arm" $?
  local c; for c in $OPCAND $OPSUPC $OPOLD $OPSERVE; do gc cat-file -e "$c^{commit}"; need "the clone holds commit ${c:0:8}" $?; done
}
op_root() { # a fixture release root $OPROOT owned by arm: OLDR, NEWR, PREVR built with CAND's hashing (as d4_root); current=NEWR previous=OLDR
  local id
  install -d -o arm -g arm -m 0755 $OPROOT $OPROOT/releases || { echo "STOP op root"; exit 1; }
  for id in $OLDR $NEWR $PREVR; do
    asarm /usr/bin/bash -c "d=$OPROOT/releases/$id && mkdir -p \$d/deploy \$d/.next/standalone/.next && printf '// op fixture supervisor %s\n' $id > \$d/deploy/server-cluster.mjs && printf 'module.exports = 0;\n' > \$d/.next/standalone/server.js && printf '%s' ${id#*-} > \$d/.next/standalone/.next/BUILD_ID && $NODE $CHK/r12/make-release.mjs $CHK \$d $id $(printf '%.0s0' {1..40}) ${id#*-}" > /dev/null \
      || { echo "STOP op fixture release $id"; exit 1; }
  done
  rb_links $NEWR $OLDR
  L FIXTURE "release root $OPROOT (arm): $(rbl); also releases/$PREVR; hashed by $CHK/deploy/release.mjs"
}
rb_links() { # CURRENT PREVIOUS (release ids): reset the two links as arm
  asarm /usr/bin/bash -c "cd $OPROOT && rm -f current previous && ln -s releases/$1 current && ln -s releases/$2 previous" || { echo "STOP op links"; exit 1; }
}
rbl() { echo "current=$(readlink $OPROOT/current) previous=$(readlink $OPROOT/previous)"; }
rb_run() { # LABEL ARGS...: the shipped r1-rollback.sh in operator form as arm (TMPDIR unset, so /tmp); sets OUT RC NC L0 L1
  local lbl=$1; shift
  : > $OPLOG; L0=$(rbl)
  L RUN "$lbl: r1-rollback.sh $*"
  run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- $* < $OPRB"
  NC=$(grep -c '' $OPLOG); L1=$(rbl)
}
rb_check() { # LABEL: the bound-tools assertions after a `links` run on a drifted checkout (OUT RC NC L0 L1 from rb_run)
  has "$OUT" "TOOLS BOUND"; need "$1: the output has TOOLS BOUND" $?
  ! has "$OUT" DRIFTED-TOOL-RAN && ! grep -qF DRIFTED-TOOL-RAN $OPLOG; need "$1: DRIFTED-TOOL-RAN appears nowhere (script output, node log)" $?
  grep -F '/tmp/r1-tools.' $OPLOG | grep -F "/deploy/release.mjs verify $OLDR" > /dev/null; need "$1: node ran /tmp/r1-tools.*/deploy/release.mjs verify $OLDR" $?
  ! grep -qF "$OPCHK/deploy/release.mjs" $OPLOG; need "$1: no node call names the checkout's own deploy/release.mjs" $?
  [ -z "$(ls -d /tmp/r1-tools.* 2> /dev/null)" ]; need "$1: no /tmp/r1-tools.* directory remains after exit (the EXIT trap removed it)" $?
  if [ "$(readlink $OPROOT/current)" = "releases/$NEWR" ]; then [ "$L1" = "$L0" ]; need "$1: the links did not switch and are unchanged ($L1)" $?
    ! has "$OUT" "ROLLBACK RESULT LINKS SWITCHED" && ! has "$OUT" "ROLLBACK LEDGER" && has "$OUT" "STOP release.mjs rollback exited"; need "$1: CAND-M: no LINKS SWITCHED line and no ROLLBACK LEDGER line when release.mjs refused (links unchanged), and the STOP line names its exit" $?
  else L REAL "RECORD $1: the links SWITCHED ($L0 -> $L1): the host gate admitted the rollback in this container"
    # CAND-M: the restart instruction comes first, then the ledger verdict (the fixture OLDR release records head 118, the script passes --ledger-head 119 --accept-schema-ahead 119), then D-R5
    [ $RC = 0 ] && has "$OUT" "ROLLBACK LEDGER PASS: release.mjs printed the database-1-ahead-accepted line for 119_draftguru_gate_app_read.sql" && has "$OUT" "D-R5: no GAP-029 production stage may run" \
      && [ "$(grep -n 'ROLLBACK RESULT LINKS SWITCHED' <<< "$OUT" | head -n 1 | cut -d: -f1)" -lt "$(grep -n 'ROLLBACK LEDGER' <<< "$OUT" | head -n 1 | cut -d: -f1)" ]
    need "$1: CAND-M: switched links: exit 0, LINKS SWITCHED (restart instruction) BEFORE ROLLBACK LEDGER PASS, then the D-R5 line" $?
  fi
  L REAL "RECORD $1: exit $RC; node calls $NC; last 15 lines: $(tail -n 15 <<< "$OUT" | tr '\n' '|')"
}
p1case() { # LABEL: the fixture-dated P1 in operator form with PREP; sets OUT RC NC H0 H1 S0 S1 (node calls, HEAD and a hash of git status before and after)
  : > $OPLOG
  H0=$(asarm git -C $OPCHK rev-parse HEAD 2>&1); S0=$(asarm git -C $OPCHK status --porcelain 2>&1 | sha256sum | cut -c1-16)
  L CASE "$1: before: HEAD $H0, status hash $S0"
  run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- $OPPREP < $OPFIX"
  NC=$(grep -c '' $OPLOG); H1=$(asarm git -C $OPCHK rev-parse HEAD 2>&1); S1=$(asarm git -C $OPCHK status --porcelain 2>&1 | sha256sum | cut -c1-16)
  L CASE "$1: after: exit $RC, node calls $NC, HEAD $H1, status hash $S1"
}
# ------------------------------------------------------------------ Astra R1 (2 Dec 2026): fixture-dated copies, P2's fetch guard, P4's sitting date
OPP2=/srv/op-p2-fixture.sh; OPP2R2=/srv/op-p2-r2-fixture.sh; OPNR=/srv/no-such-remote.bundle; P4F=/srv/op-p4-fixture
OPBAN='# FIXTURE-NOT-APPROVED: a fixture-dated copy made by the d4p4 harness; never ship it'
fx_check() { # LABEL SHIPPED COPY NREPL: COPY differs from SHIPPED by the banner added at line 2 and NREPL dated literals replacing NREPL PENDING literals
  local DF a r; DF=$(diff "$2" "$3"); a=$(grep -c '^> ' <<< "$DF"); r=$(grep -c '^< ' <<< "$DF")
  L FIXTURE "$1: diff shipped -> $3 (sha256 $(sha256sum < "$3" | cut -c1-16)): $(tr '\n' '|' <<< "$DF" | cut -c1-500)"
  [ "$r" = "$4" ] && [ "$a" = $(( $4 + 1 )) ] && [ "$(grep -c '^[<>] ' <<< "$DF")" = $(( 2 * $4 + 1 )) ] \
    && [ "$(grep -c "^< [A-Z_]*='[^']*'" <<< "$DF")" = "$4" ] && [ "$(grep -c "^> .*   # FIXTURE-NOT-APPROVED\$" <<< "$DF")" = "$4" ] \
    && grep -qxF "> $OPBAN" <<< "$DF" && [ "$(sed -n 2p "$3")" = "$OPBAN" ]
  need "$1: the copy differs from the shipped bytes by exactly $(( $4 + 1 )) added lines (banner at line 2, $4 dated literal(s) marked FIXTURE-NOT-APPROVED) and $4 removed shipped literal(s) (PENDING, or the dated one)" $?
}
p2case() { # LABEL SCRIPT: a fixture-dated P2 in operator form with PREP and the ACTIVE hold $H; sets OUT RC NC H0 H1 O0 O1 S0 S1
  : > $OPLOG      # (node calls; HEAD, refs/remotes/origin/main and a hash of git status, before and after)
  H0=$(gc rev-parse HEAD 2>&1); O0=$(gc rev-parse refs/remotes/origin/main 2>&1); S0=$(gc status --porcelain --untracked-files=all 2>&1 | sha256sum | cut -c1-16)
  L CASE "$1: before: HEAD $H0, origin/main $O0, status hash $S0"
  run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- $OPPREP $H < $2"
  NC=$(grep -c '' $OPLOG); H1=$(gc rev-parse HEAD 2>&1); O1=$(gc rev-parse refs/remotes/origin/main 2>&1); S1=$(gc status --porcelain --untracked-files=all 2>&1 | sha256sum | cut -c1-16)
  L CASE "$1: after: exit $RC, node calls $NC, HEAD $H1, origin/main $O1, status hash $S1"
}
p2_clean_old() { # LABEL: the checkout is clean OLD on main and refs/remotes/origin/main is PREP
  [ "$(gc rev-parse HEAD)" = $OPOLD ] && [ "$(gc rev-parse --abbrev-ref HEAD)" = main ] && [ -z "$(gc status --porcelain --untracked-files=all)" ] && [ "$(gc rev-parse refs/remotes/origin/main)" = $OPPREP ]
  need "$1: clean OLD ${OPOLD:0:8} on main, refs/remotes/origin/main = PREP ${OPPREP:0:8}" $?
}
# ------------------------------------------------------------------ DATED PACKET (2 Dec 2026): literal-agnostic helpers and the fake clock (header item 7)
hasre() { grep -qE -- "$2" <<< "$1"; }   # OUTPUT ERE
lit1() { # FILE NAME: the value of the one top-level NAME='...' line of $IN/FILE; MISSING or MULTIPLE otherwise
  local v; v=$(sed -n "s/^$2='\([^']*\)'.*\$/\1/p" "$IN/$1" 2> /dev/null)
  case $(grep -c . <<< "$v") in 1) printf '%s' "$v";; 0) printf MISSING;; *) printf MULTIPLE;; esac; }
DATED=0; SLV=PENDING; CUV=PENDING; RBV=PENDING; TD=
lit_state() { # reads the shipped literals from the sent bytes; sets SLV CUV RBV DATED TD; asserts their shape and, when dated, that today is not the sitting date
  local f
  SLV=$(lit1 r1-p1-precheck.sh SITTING_DATE); CUV=$(lit1 r1-p4-gate-promote.sh CUTOFF_LOCAL); RBV=$(lit1 r1-p4-gate-promote.sh RESTART_BY_LOCAL)
  for f in r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh; do [ "$(lit1 $f SITTING_DATE)" = "$SLV" ] || SLV=DIFFERS; done
  TD=$(TZ=Australia/Melbourne date +%F)
  if [ "$SLV" = PENDING ]; then
    DATED=0; [ "$CUV" = PENDING ] && [ "$RBV" = PENDING ]
    need "shipped literals (PENDING branch): SITTING_DATE PENDING in P1, P2, P3 and rawhead; CUTOFF_LOCAL and RESTART_BY_LOCAL PENDING" $?
  else
    DATED=1
    [[ $SLV =~ ^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$ ]] && [ "$(date -u -d "$SLV" +%F 2> /dev/null)" = "$SLV" ] && HMRE='^([01][0-9]|2[0-3]):[0-5][0-9]$' \
      && [[ $CUV == "$SLV "* && ${CUV#"$SLV "} =~ $HMRE && $RBV == "$SLV "* && ${RBV#"$SLV "} =~ $HMRE ]] && [ $(( $(TZ=Australia/Melbourne date -d "$RBV" +%s) - $(TZ=Australia/Melbourne date -d "$CUV" +%s) )) = 300 ]
    need "shipped literals (DATED branch): one real date '$SLV' in P1, P2, P3 and rawhead, CUTOFF_LOCAL and RESTART_BY_LOCAL '$SLV HH:MM', restart = cutoff + 300 s (got '$SLV' '$CUV' '$RBV')" $?
    [ "$TD" != "$SLV" ]; need "today in Australia/Melbourne ($TD) is not the sitting date $SLV (the real-clock STOP checks, and the fixture-dated copies, need a different day; never rehearse on the sitting day itself)" $?
  fi
  L FIXTURE "shipped literals: SITTING_DATE '$SLV', CUTOFF_LOCAL '$CUV', RESTART_BY_LOCAL '$RBV': the $([ $DATED = 1 ] && echo DATED || echo PENDING) branch; today in Australia/Melbourne is $TD"
}
dshift() { date -u -d "@$(( $(date -u -d "$1 12:00:00 UTC" +%s) + $2 * 86400 ))" +%F; }   # DATE DAYS: the calendar date DAYS away (UTC-noon arithmetic; never `date -d "D 12:00 - 1 day"`, which GNU date reads as a -01:00 zone offset)
nextday_awk() { # YYYY-MM-DD: the next calendar date by plain arithmetic, independent of GNU date (a cross-check, month and year ends included)
  awk -v d="$1" 'BEGIN { split(d, a, "-"); y = a[1] + 0; m = a[2] + 0; n = a[3] + 0; split("31 28 31 30 31 30 31 31 30 31 30 31", ml, " ")
    ml[2] = 28 + ((y % 4 == 0 && y % 100 != 0) || y % 400 == 0); n++; if (n > ml[m]) { n = 1; m++; if (m > 12) { m = 1; y++ } } printf "%04d-%02d-%02d\n", y, m, n }'; }
CLK=/srv/clock
clk_setup() { # the fake-clock date SHIM, harness only; never part of the packet
  install -d -m 0755 $CLK || { echo "STOP clock dir"; exit 1; }
  cat > $CLK/date << 'SHIM'
#!/bin/bash
# d4p4 FAKE-CLOCK SHIM (harness only). With -d/--date/-r/--reference/-f/--file/-s/--set among the arguments it execs the real date unchanged;
# otherwise it reads the clock as the instant FAKE_NOW_MS (epoch milliseconds, 13 digits) and prints it through the real date with the same arguments.
for a in "$@"; do
  case $a in -d*|--date|--date=*|-r*|--reference|--reference=*|-f*|--file|--file=*|-s*|--set|--set=*) exec /usr/bin/date "$@";; esac
done
[[ ${FAKE_NOW_MS:-} =~ ^[0-9]{13}$ ]] || { echo "date shim: FAKE_NOW_MS is unset or not 13 digits" >&2; exit 99; }
exec /usr/bin/date -d "@${FAKE_NOW_MS%???}.${FAKE_NOW_MS: -3}" "$@"
SHIM
  chmod 0755 $CLK/date && [ -x $CLK/date ] || { echo "STOP clock shim"; exit 1; }
}
fk() { # "YYYY-MM-DD HH:MM:SS" [MS]: that Australia/Melbourne wall time as epoch milliseconds (the harness's own real date)
  local s; s=$(TZ=Australia/Melbourne date -d "$1" +%s) || return 1; printf '%s' $(( s * 1000 + ${2:-0} )); }
asclk() { # EPOCH_MS CMD...: as arm, with the date shim first on PATH and the fake clock at EPOCH_MS
  local ms=$1; shift; asarm env PATH=$CLK:/usr/local/bin:/usr/bin:/bin FAKE_NOW_MS=$ms "$@"; }
clk_control() { # the shim is effective, passes -d through unchanged, and without it on PATH the same call reads the real clock
  local F0 CT R0 R1 W0 W1
  F0=$(fk "2026-12-16 10:45:00" 123)
  CT=$(asclk $F0 /usr/bin/bash -c 'TZ=Australia/Melbourne date "+%F %T %Z"; date +%s%3N; date -u +%FT%TZ; date -u -d "2026-01-02 03:04:05" +%s' 2>&1)
  L CHECK "shim control at the fake instant $F0: $(tr '\n' '|' <<< "$CT")"
  [ "$(sed -n 1p <<< "$CT")" = "2026-12-16 10:45:00 AEDT" ] && [ "$(sed -n 2p <<< "$CT")" = "$F0" ] && [ "$(sed -n 3p <<< "$CT")" = "2026-12-15T23:45:00Z" ]
  need "clock shim: with FAKE_NOW_MS=$F0 and the shim first on PATH, date reads 2026-12-16 10:45:00 AEDT, +%s%3N = $F0, -u +%FT%TZ = 2026-12-15T23:45:00Z" $?
  [ "$(sed -n 4p <<< "$CT")" = "$(date -u -d '2026-01-02 03:04:05' +%s)" ]; need "clock shim: a call with -d is passed to the real date unchanged" $?
  W0=$(date +%s); R0=$(asarm /usr/bin/bash -c 'date +%s'); W1=$(date +%s)
  [ "$R0" -ge "$W0" ] && [ "$R0" -le "$W1" ] && [ "$R0" != "$(( F0 / 1000 ))" ]
  need "without the shim on PATH the same call reads the REAL clock ($R0, between $W0 and $W1; the fake instant is $(( F0 / 1000 )))" $?
}
clk_stage() { # stages the shipped scripts the fake-clock scenarios run, mode 0644 in /srv (the operator's `bash -s -- ARGS < script` form)
  local sc lbl scr
  for sc in "p1|r1-p1-precheck.sh" "p2|r1-p2-ff.sh" "p3|r1-p3-build.sh" "rh|r1-rawhead.sh" "p4|r1-p4-gate-promote.sh"; do
    IFS='|' read -r lbl scr <<< "$sc"; install -m 0644 $IN/$scr /srv/op-clk-$lbl.sh || { echo "STOP staging $scr"; exit 1; }
  done
}
clrun() { # LABEL CLOCK-MS SCRIPT ARGS...: the SHIPPED script in operator form as arm under the fake clock; sets OUT RC NC (node calls)
  local lbl=$1 ms=$2 scr=$3; shift 3
  : > $OPLOG; L CASE "$lbl: fake clock $ms = $(TZ=Australia/Melbourne date -d "@$(( ms / 1000 ))" '+%F %T %Z') + $(( ms % 1000 )) ms; ${scr##*/} $*"
  run both asclk "$ms" timeout 180 /usr/bin/bash -c "exec /usr/bin/bash -s -- $* < $scr"
  NC=$(grep -c '' $OPLOG)
}
ISO() { date -u -d "@$(( $1 / 1000 ))" +%FT%TZ; }               # the UTC second of a fake instant (the harness's real date)
mdate() { TZ=Australia/Melbourne date -d "@$(( $1 / 1000 ))" +%F; }   # the Melbourne date of a fake instant
gstate() { echo "$(gc rev-parse HEAD 2>&1) $(gc status --porcelain --untracked-files=all 2>&1 | sha256sum | cut -c1-16)"; }
g_pass() { # LABEL CLOCK-MS BANNER: the date gate admitted the run; BANNER (may be empty) is the script's own timestamp line, which must read the fake instant
  has "$OUT" "PASS sitting date $SLV = today (Australia/Melbourne, $ZA)"; need "$1: PASS sitting date $SLV = today (Australia/Melbourne, $ZA)" $?
  ! has "$OUT" "STOP today is"; need "$1: no sitting-date STOP" $?
  [ -z "${3:-}" ] || { has "$OUT" "== R1 $3 $(ISO $2)"; need "$1: the script's own timestamp reads the fake instant ('== R1 $3 $(ISO $2)')" $?; }
}
g_stop() { # LABEL CLOCK-MS: the date gate refused: that instant's Melbourne date is not the sitting date; nothing read, leased or changed
  local t; t=$(mdate $2)
  [ $RC = 1 ]; need "$1: exit 1" $?
  has "$OUT" "STOP today is $t (Australia/Melbourne), not the approved sitting date $SLV; nothing was read or changed"; need "$1: 'STOP today is $t (Australia/Melbourne), not the approved sitting date $SLV; nothing was read or changed'" $?
  ! has "$OUT" "PASS sitting date" && ! has "$OUT" LEASE && ! has "$OUT" "PASS checkout" && ! has "$OUT" "PASS start checkout"; need "$1: no PASS line and no LEASE line" $?
  [ "$NC" = 0 ]; need "$1: zero node calls (/srv/op-node.log is empty)" $?
}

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
  early_in_second; hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none
  ! grep -q '^PHASE4 HOLD RELEASING ' <<< "$HOUT"; need "the hold never printed RELEASING: the lease was free at once" $?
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
lease-preamble)        # r12: the use-lease block of the five leased successor scripts (byte-identical; CAND5: r1-m119-migrate.sh), run as arm: STOP with no lease,
                       # no hold, another id, a releasing hold; LEASE ACTIVE under the ACTIVE hold, and the lease is then held
  inval "fixture: E1"; E1=$(epoch)
  for f in r1-p2-ff.sh r1-p3-build.sh r1-p4-gate-promote.sh r1-p5-accept.sh r1-m119-migrate.sh; do
    sed -n '/^# --- R6 r12 use lease/,/^# --- end of the r12 use lease$/p' $IN/$f > /srv/r12-lease-$f; done
  BS=$(sha256sum /srv/r12-lease-* | awk '{print $1}' | sort -u); [ "$(wc -l <<< "$BS")" = 1 ] && [ "$(wc -l < /srv/r12-lease-r1-p2-ff.sh)" -gt 20 ]
  need "the lease block is byte-identical in P2, P3, P4, P5 and r1-m119-migrate.sh ($(ls /srv/r12-lease-* | wc -l) files; sha256 ${BS:0:16}, $(wc -l < /srv/r12-lease-r1-p2-ff.sh) lines)" $?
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
  lit_state   # DATED PACKET: the shipped literals decide the branch of the whole-script run below (the p4_cutoff PENDING/boundary checks take their own arguments)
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
  run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- 3439bb3f3c5e-d4P4Fixture 0123456789abcdef < $P4S"
  [ $RC = 1 ]; need "the NEW P4 script, literal unchanged, exits 1" $?
  if [ $DATED = 0 ]; then
    has "$OUT" STOP && has "$OUT" PENDING; need "it STOPs on the PENDING cutoff" $?
    XW="whole script STOPs on PENDING exit 1 before the lease and any link"
  else   # DATED PACKET: the shipped literals are dated; the real clock is another day, so P4 STOPs on the sitting date (R2-008) before the checkout check and the lease
    hasre "$OUT" "STOP today is [0-9]{4}-[0-9]{2}-[0-9]{2} \(Australia/Melbourne\), not the approved sitting date $SLV; nothing was read or changed"; need "it STOPs on the real clock: 'STOP today is <today> (Australia/Melbourne), not the approved sitting date $SLV'" $?
    has "$OUT" "STOP P4 runs only on the approved sitting date"; need "and prints 'STOP P4 runs only on the approved sitting date'" $?
    ! has "$OUT" PENDING && ! has "$OUT" "PASS sitting date" && ! has "$OUT" "PASS checkout" && ! grep -qE '^STOP (cannot read HEAD|checkout)' <<< "$OUT"; need "no PENDING text, no PASS line, and the checkout check was never reached" $?
    CE=$(asarm /usr/bin/bash -c "export R1_LIB_ONLY=1; . $P4S; p4_cutoff \"\$CUTOFF_LOCAL\"" 2> /dev/null < /dev/null); RE2=$(asarm /usr/bin/bash -c "export R1_LIB_ONLY=1; . $P4S; p4_cutoff \"\$RESTART_BY_LOCAL\" 'restart deadline'" 2> /dev/null < /dev/null)
    [ "$CE" = "$(TZ=Australia/Melbourne date -d "$CUV" +%s)" ] && [ "$RE2" = "$(TZ=Australia/Melbourne date -d "$RBV" +%s)" ] && [ $(( RE2 - CE )) = 300 ]
    need "the shipped literals read as real Australia/Melbourne times: cutoff $CE = $CUV, restart $RE2 = $RBV, restart - cutoff = 300 s (5 minutes, within the 30-minute rule)" $?
    [ "$(grep -cF 'no later than $RESTART_BY_LOCAL (Australia/Melbourne)' $P4S)" = 1 ]; need "the printed 'P4 RESULT PROMOTED ... no later than <RESTART_BY_LOCAL> (Australia/Melbourne)' line names the restart deadline literal" $?
    XW="whole script STOPs on the sitting date (real clock) exit 1 before the lease and any link; shipped literals $CUV/$RBV read back, restart-cutoff=300 s"
  fi
  ! has "$OUT" LEASE && [ ! -e /run/afldb-access ] && [ -z "$(lessees)" ]; need "no use lease was taken: no LEASE line, no /run/afldb-access, no lessee" $?
  ! has "$OUT" "== R1 P4 host-gate" && ! has "$OUT" "== R1 P4 promote"; need "neither the host-gate nor the promote step was reached" $?
  [ "$(readlink $AR/current) $(readlink $AR/previous)" = "$LK0" ] && [ ! -e $AR/events.log ]; need "links unchanged and no events.log written ($LK0)" $?
  X="p4_cutoff PENDING/''/tomorrow/date-only/with-seconds/2026-02-30=rc 1 STOP,well-formed=rc 0 10 digits,p4_before_cutoff exact=0 +1ms=1,$XW";;
op-date-gate)          # D4 amended (a), literal-agnostic (was op-pending): the five shipped scripts whose literal is SITTING_DATE (P1, P2, P3, r1-rawhead.sh baseline and check),
                       # as arm in operator form on a host named afldb-prod, on the REAL clock: each must STOP at the date gate right after the host guard, exit 1,
                       # before any lease, node call or git call. PENDING branch: `STOP sitting date PENDING` (unchanged). DATED branch: `STOP today is <today>
                       # (Australia/Melbourne), not the approved sitting date <SL>; nothing was read or changed` (today is never SL: asserted by lit_state). Rawhead CHECK
                       # mode has no real-date gate: dated, it is recorded as running past the format check (W1-001). The checkout directory exists but is not a git
                       # repository, and no hold or use lease exists, so only the date gate can stop them. Nothing under /home/arm may be written.
  op_fixture; lit_state
  [ ! -e /run/afldb-access ]; need "before: no /run/afldb-access (no hold, no use lease) on this boot" $?
  mark; PENDLN='STOP sitting date PENDING'
  if [ $DATED = 1 ]; then PENDLN="STOP today is [0-9]{4}-[0-9]{2}-[0-9]{2} \(Australia/Melbourne\), not the approved sitting date $SLV; nothing was read or changed"; fi
  for e in "p1|r1-p1-precheck.sh|$OPPREP|$PENDLN" "p2|r1-p2-ff.sh|$OPPREP 0123456789abcdef|$PENDLN" "p3|r1-p3-build.sh|0123456789abcdef|$PENDLN" \
           "rawhead-baseline|r1-rawhead.sh|baseline none|$PENDLN" "rawhead-check|r1-rawhead.sh|check none|$PENDLN: check mode needs the dated baseline file"; do
    IFS='|' read -r lbl scr args want <<< "$e"
    install -m 0644 $IN/$scr /srv/op-$lbl.sh || { echo "STOP staging $scr"; exit 1; }
    [ "$(grep -c "^SITTING_DATE='$SLV'" /srv/op-$lbl.sh)" = 1 ] && [ "$(grep -c '^SITTING_DATE=' /srv/op-$lbl.sh)" = 1 ]; need "$lbl: the shipped $scr carries the top-level literal SITTING_DATE='$SLV' once" $?
    : > $OPLOG
    run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- $args < /srv/op-$lbl.sh"
    if [ $DATED = 1 ] && [ "$lbl" = rawhead-check ]; then   # W1-001: no date gate in check mode; it passes the format check and fails later (no .env in this fixture)
      [ $RC != 0 ]; need "$lbl: exit non-zero (check mode passes its format check, then stops: this fixture checkout has no .env)" $?
      has "$OUT" "== R1 rawhead check" && ! has "$OUT" "STOP today is" && ! has "$OUT" "STOP sitting date"; need "$lbl: the run got past the format check ('== R1 rawhead check') and printed no sitting-date STOP (rawhead CHECK mode has no real-date gate, W1-001)" $?
    else
      [ $RC = 1 ]; need "$lbl: exit 1" $?
      if [ $DATED = 1 ]; then hasre "$OUT" "$want"; else has "$OUT" "$want"; fi; need "$lbl: the output has '$want'" $?
    fi
    ! has "$OUT" LEASE && [ ! -e /run/afldb-access ]; need "$lbl: no LEASE line and no /run/afldb-access was created" $?
    [ "$(grep -c '' $OPLOG)" = 0 ]; need "$lbl: zero node calls (/srv/op-node.log is empty)" $?
    ! has "$OUT" "PASS sitting date" && ! has "$OUT" "PASS checkout" && ! has "$OUT" "PASS start checkout"; need "$lbl: no PASS line past the date gate" $?
  done
  # P4 on the real clock (operator form, both branches): PENDING STOPs on the PENDING cutoff, dated STOPs on the sitting date (R2-008); no lease, no link read
  install -m 0644 $IN/r1-p4-gate-promote.sh /srv/op-p4.sh || { echo "STOP staging P4"; exit 1; }
  : > $OPLOG; run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- 3439bb3f3c5e-d4P4Fixture 0123456789abcdef < /srv/op-p4.sh"
  [ $RC = 1 ]; need "p4: exit 1" $?
  if [ $DATED = 0 ]; then has "$OUT" "STOP promotion cutoff PENDING"; need "p4: the output has 'STOP promotion cutoff PENDING'" $?
  else hasre "$OUT" "STOP today is [0-9]{4}-[0-9]{2}-[0-9]{2} \(Australia/Melbourne\), not the approved sitting date $SLV; nothing was read or changed" && has "$OUT" "STOP P4 runs only on the approved sitting date"
    need "p4: the output has 'STOP today is <today> (Australia/Melbourne), not the approved sitting date $SLV' and 'STOP P4 runs only on the approved sitting date'" $?; fi
  ! has "$OUT" LEASE && [ ! -e /run/afldb-access ] && ! has "$OUT" "PASS" && [ "$(grep -c '' $OPLOG)" = 0 ]; need "p4: no LEASE line, no /run/afldb-access, no PASS line, zero node calls" $?
  W=$(find /home/arm -newer $IN/marker 2> /dev/null); L CHECK "paths under /home/arm newer than the marker: $(tr '\n' ' ' <<< "$W")"
  [ -z "$W" ]; need "no file under /home/arm was created or changed by any of the six runs (found: ${W//$'\n'/ })" $?
  if [ $DATED = 0 ]; then X="P1/P2/P3/rawhead-baseline=exit 1 'STOP sitting date PENDING',rawhead-check=exit 1 'check mode needs the dated baseline file',P4=exit 1 'STOP promotion cutoff PENDING',no LEASE line,no /run/afldb-access,zero node calls,nothing written under /home/arm"
  else X="DATED $SLV: P1/P2/P3/rawhead-baseline/P4=exit 1 'STOP today is <today> (Australia/Melbourne), not the approved sitting date $SLV' on the real clock,rawhead-check=no date gate (W1-001),no LEASE line,no /run/afldb-access,zero node calls,nothing written under /home/arm"; fi;;
op-p1-gate)            # D4 amended (b): P1's start-checkout gate, on a FIXTURE-dated copy of the shipped r1-p1-precheck.sh (only the SITTING_DATE line
                       # and a line-2 banner differ; asserted with diff) in a bundle clone of the repository at /home/arm/projects/afldb. Cases (a)-(e)
                       # must STOP at the gate with zero node calls; (e) is the corrupt .git/index whose `git status` exits 128 with EMPTY stdout, which
                       # the old `[ -z "$(git status --porcelain)" ]` test passed. (f) is the positive control: P1 passes the gate, then reaches its
                       # first node call. The fixture copy lives only in /srv, is marked FIXTURE-NOT-APPROVED and is never shipped.
  op_fixture; op_clone; lit_state
  ZA=$(TZ=Australia/Melbourne date +%Z); SD=$(TZ=Australia/Melbourne date +%F); RE='^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
  L FIXTURE "TZ=Australia/Melbourne reads '$ZA', today there is $SD; /usr/share/zoneinfo/Australia/Melbourne is $([ -e /usr/share/zoneinfo/Australia/Melbourne ] && echo present || echo ABSENT)"
  [ "$ZA" = AEDT ] || [ "$ZA" = AEST ]; need "tz data: TZ=Australia/Melbourne reads AEDT or AEST (it reads '$ZA'; without tzdata r1_sitting_date admits no date at all)" $?
  [[ $SD =~ $RE ]]; need "today's Australia/Melbourne date '$SD' is a YYYY-MM-DD the P1 date check accepts" $?
  [ "$(grep -c "^SITTING_DATE='$SLV'" $IN/r1-p1-precheck.sh)" = 1 ] && [ "$(grep -c '^SITTING_DATE=' $IN/r1-p1-precheck.sh)" = 1 ]; need "the shipped P1 has exactly one top-level SITTING_DATE='$SLV' line" $?
  sed -e "s/^SITTING_DATE='[^']*'.*\$/SITTING_DATE='$SD'   # FIXTURE-NOT-APPROVED/" \
      -e '1a # FIXTURE-NOT-APPROVED: a fixture-dated copy made by the d4p4 harness; never ship it' $IN/r1-p1-precheck.sh > $OPFIX && chmod 0644 $OPFIX || { echo "STOP fixture P1"; exit 1; }
  DF=$(diff $IN/r1-p1-precheck.sh $OPFIX); L FIXTURE "diff shipped P1 -> $OPFIX (sha256 $(sha256sum < $OPFIX | cut -c1-16)): $(tr '\n' '|' <<< "$DF" | cut -c1-400)"
  [ "$(grep -c '^> ' <<< "$DF")" = 2 ] && [ "$(grep -c '^< ' <<< "$DF")" = 1 ] && [ "$(grep -c '^[<>] ' <<< "$DF")" = 3 ] \
    && grep -q "^< SITTING_DATE='$SLV'" <<< "$DF" && grep -qxF "> SITTING_DATE='$SD'   # FIXTURE-NOT-APPROVED" <<< "$DF" \
    && [ "$(sed -n 2p $OPFIX)" = '# FIXTURE-NOT-APPROVED: a fixture-dated copy made by the d4p4 harness; never ship it' ]
  need "the fixture copy differs from the shipped P1 by exactly two added lines (banner at line 2, dated literal) and one removed line (the shipped literal, PENDING or dated)" $?
  asarm /usr/bin/bash -c "mkdir -p $OPROOT/releases && ln -s releases/$OLDR $OPROOT/current && ln -s releases/$PREVR $OPROOT/previous" || { echo "STOP op root links"; exit 1; }
  # (a) the superseded candidate 18a018d6
  gc checkout -q main && gc reset -q --hard $OPSUPC; [ "$(gc rev-parse HEAD)" = $OPSUPC ]; need "(a) setup: main is at the superseded 18a018d6" $?
  p1case a
  [ $RC = 1 ] && has "$OUT" "STOP checkout HEAD $OPSUPC is none of SERVE" && ! has "$OUT" "PASS start checkout" && [ "$NC" = 0 ] && [ "$H1" = "$H0" ] && [ "$H0" = $OPSUPC ] && [ "$S1" = "$S0" ]
  need "(a) HEAD at 18a018d6: exit 1, 'STOP checkout HEAD $OPSUPC is none of SERVE', zero node calls, HEAD and git status unchanged" $?
  # (b) PREP (origin/main): the tip of main is never a start state
  gc reset -q --hard $OPPREP; [ "$(gc rev-parse HEAD)" = $OPPREP ]; need "(b) setup: main is at PREP" $?
  p1case b
  [ $RC = 1 ] && has "$OUT" "STOP checkout HEAD $OPPREP is none of SERVE" && ! has "$OUT" "PASS start checkout" && [ "$NC" = 0 ] && [ "$H1" = "$H0" ] && [ "$H0" = $OPPREP ] && [ "$S1" = "$S0" ]
  need "(b) HEAD at PREP: exit 1, 'STOP checkout HEAD $OPPREP is none of SERVE', zero node calls, HEAD and git status unchanged" $?
  # (c) clean OLD, detached
  gc checkout -q --detach $OPOLD; [ "$(gc rev-parse HEAD)" = $OPOLD ] && [ -z "$(gc status --porcelain)" ]; need "(c) setup: clean OLD, detached HEAD" $?
  p1case c
  [ $RC = 1 ] && has "$OUT" "is on 'HEAD', not main" && ! has "$OUT" "PASS start checkout" && [ "$NC" = 0 ] && [ "$H1" = "$H0" ] && [ "$S1" = "$S0" ]
  need "(c) detached HEAD at OLD: exit 1, \"is on 'HEAD', not main\", zero node calls, HEAD and git status unchanged" $?
  # (d) OLD on main with an untracked file
  gc checkout -q main && gc reset -q --hard $OPOLD && asarm /usr/bin/bash -c "echo stray > $OPCHK/op-untracked.txt"; [ "$(gc rev-parse HEAD)" = $OPOLD ] && [ "$(gc status --porcelain)" = '?? op-untracked.txt' ]
  need "(d) setup: OLD on main with one untracked file" $?
  p1case d
  [ $RC = 1 ] && has "$OUT" "is not clean" && ! has "$OUT" "PASS start checkout" && [ "$NC" = 0 ] && [ "$H1" = "$H0" ] && [ -e $OPCHK/op-untracked.txt ] && [ "$S1" = "$S0" ]
  need "(d) untracked file: exit 1, 'is not clean', zero node calls, HEAD unchanged, the untracked file is still there" $?
  rm -f $OPCHK/op-untracked.txt; [ -z "$(gc status --porcelain)" ]; need "(d) cleanup: the checkout is clean again" $?
  # (e) OLD on main with a corrupt index
  cp -p $OPCHK/.git/index /srv/op-index.save && asarm /usr/bin/bash -c "printf 'GARBAGEGARBAGE!!' > $OPCHK/.git/index" && [ "$(stat -c %s $OPCHK/.git/index)" = 16 ]; need "(e) setup: .git/index replaced by 16 garbage bytes (the original saved)" $?
  o=$(asarm git -C $OPCHK status --porcelain 2> /dev/null); rc=$?; L CHECK "(e) git status --porcelain as arm: exit $rc, stdout [${o}]"
  [ $rc != 0 ] && [ -z "$o" ]; need "(e) the defect: git status --porcelain exits non-zero ($rc) with EMPTY stdout" $?
  OLDSTYLE=$(asarm /usr/bin/bash -c "[ -z \"\$(git -C $OPCHK status --porcelain 2>/dev/null)\" ] && echo OLD-STYLE-PASSES")
  [ "$OLDSTYLE" = OLD-STYLE-PASSES ]; need "(e) the old test [ -z \"\$(git status --porcelain)\" ] wrongly PASSES on the corrupt index ($OLDSTYLE)" $?
  p1case e
  [ $RC = 1 ] && has "$OUT" "STOP git status failed" && ! has "$OUT" "PASS start checkout" && [ "$NC" = 0 ] && [ "$H1" = "$H0" ]
  need "(e) corrupt index: exit 1, 'STOP git status failed', no 'PASS start checkout' line, zero node calls, HEAD unchanged" $?
  cp -p /srv/op-index.save $OPCHK/.git/index && chown arm:arm $OPCHK/.git/index; [ -z "$(gc status --porcelain)" ]; need "(e) cleanup: the original index is restored and the checkout is clean" $?
  # (f) positive control: clean OLD on main
  [ "$(gc rev-parse HEAD)" = $OPOLD ] && [ "$(gc rev-parse --abbrev-ref HEAD)" = main ] && [ -z "$(gc status --porcelain --untracked-files=all)" ]; need "(f) setup: clean OLD on main" $?
  p1case f
  L REAL "RECORD (f): P1 exit $RC after the gate (expected to fail later: the fixture has no release; any exit is acceptable); node calls $NC"
  has "$OUT" "PASS sitting date $SD = today (Australia/Melbourne, $ZA)"; need "(f) PASS sitting date" $?
  has "$OUT" "PASS start checkout $OPOLD on main"; need "(f) PASS start checkout 17822b29 on main" $?
  [ "$NC" -gt 0 ] && [ -s $OPLOG ]; need "(f) P1 reached a node call ($NC) after the gate: /srv/op-node.log is non-empty" $?
  ! has "$OUT" "STOP checkout" && ! has "$OUT" "STOP git status"; need "(f) no start-checkout STOP line" $?
  LP=$(grep -n 'PASS start checkout' <<< "$OUT" | head -n 1 | cut -d: -f1); LR=$(grep -nE 'release\.json|verify' <<< "$OUT" | head -n 1 | cut -d: -f1)
  [ -n "$LP" ] && { [ -z "$LR" ] || [ "$LP" -lt "$LR" ]; }; need "(f) order: 'PASS start checkout' (output line $LP) comes before any line naming release.json or verify (output line ${LR:-none})" $?
  [ "$H1" = "$H0" ] && [ "$S1" = "$S0" ]; need "(f) P1 is read-only here: HEAD and git status unchanged" $?
  X="tz AEDT/AEST,fixture copy = shipped P1 +2/-1 lines,(a) 18a018d6=STOP none of SERVE,(b) PREP=STOP none of SERVE,(c) detached=STOP on 'HEAD',(d) untracked=STOP not clean,(e) corrupt index=STOP git status failed (old test passed),each with zero node calls,(f) clean OLD=PASS start checkout then a node call";;
op-rollback-drift)     # D4 amended (c): the shipped r1-rollback.sh reads CAND's tools from the checkout's OBJECT DATABASE (r1_bind_tools: git archive of seven pinned
                       # paths into a fresh /tmp/r1-tools.XXXXXX, sha256 pins verified), never from its working tree. The checkout is at CAND with deploy/release.mjs
                       # overwritten by a stub that prints DRIFTED-TOOL-RAN and exits 97, plus an untracked file; then (run 2) HEAD is moved to OLD with
                       # `git reset --soft`, which keeps the drifted tree. In a container the release.mjs host gate may refuse the rollback itself; that is
                       # recorded, not required: the scenario proves the wiring (which release.mjs ran, and that the private directory is removed).
  op_fixture; op_clone; d4_tool; op_root
  gc checkout -q main && gc reset -q --hard $OPCAND; [ "$(gc rev-parse HEAD)" = $OPCAND ] && [ "$(gc rev-parse HEAD:deploy/release.mjs)" = $OPBLOB ]; need "setup: main is at CAND and its deploy/release.mjs is blob ${OPBLOB:0:8}" $?
  asarm /usr/bin/bash -c "printf 'PORT=3100\n' > $OPCHK/.env && mkdir -p $OPCHK/node_modules" && [ -f $OPCHK/.env ] && [ -d $OPCHK/node_modules ]; need "setup: .env (PORT=3100) and an empty node_modules in the checkout, both arm's" $?
  install -m 0644 $IN/r1-rollback.sh $OPRB || { echo "STOP staging rollback"; exit 1; }
  printf '%s\n' 'console.log("DRIFTED-TOOL-RAN"); process.exit(97)' > /srv/op-drift.mjs && chmod 0644 /srv/op-drift.mjs \
    && asarm cp /srv/op-drift.mjs $OPCHK/deploy/release.mjs && asarm /usr/bin/bash -c "echo untracked > $OPCHK/op-drift-untracked.txt"
  [ "$(gc rev-parse HEAD:deploy/release.mjs)" = $OPBLOB ] && grep -qF DRIFTED-TOOL-RAN $OPCHK/deploy/release.mjs && [ -n "$(gc status --porcelain)" ]
  need "setup: the working tree is drifted (deploy/release.mjs is the stub, one untracked file) while the object database still holds blob ${OPBLOB:0:8}" $?
  [ -z "$(ls -d /tmp/r1-tools.* 2> /dev/null)" ]; need "before: no /tmp/r1-tools.* directory" $?
  rb_links $NEWR $OLDR; rb_run drift-1 links; rb_check "run 1 (drifted tree, HEAD at CAND)"
  gc reset -q --soft $OPOLD; [ "$(gc rev-parse HEAD)" = $OPOLD ] && grep -qF DRIFTED-TOOL-RAN $OPCHK/deploy/release.mjs; need "setup: HEAD moved to OLD with git reset --soft (the drifted tree is kept)" $?
  rb_links $NEWR $OLDR; rb_run drift-2 links; rb_check "run 2 (drifted tree, HEAD at OLD)"
  # the retained rollback target missing: a STOP before the tools are bound
  rb_links $NEWR $OLDR; asarm mv $OPROOT/releases/$OLDR $OPROOT/releases/$OLDR.aside || { echo "STOP op aside"; exit 1; }
  rb_run missing-target links
  [ $RC = 1 ] && has "$OUT" "STOP the retained rollback target releases/$OLDR is missing" && ! has "$OUT" "TOOLS BOUND" && [ "$NC" = 0 ] && [ "$L1" = "$L0" ] && [ -z "$(ls -d /tmp/r1-tools.* 2> /dev/null)" ]
  need "missing target: exit 1, 'STOP the retained rollback target releases/$OLDR is missing', no TOOLS BOUND, zero node calls, links unchanged ($L1), no /tmp/r1-tools.*" $?
  asarm mv $OPROOT/releases/$OLDR.aside $OPROOT/releases/$OLDR; [ -d $OPROOT/releases/$OLDR ]; need "the retained release is restored" $?
  # verify mode refusals (no host gate, no systemd): current is not the rollback target; the BUILD_ID is not previous's
  INVX=0123456789abcdef0123456789abcdef
  rb_links $NEWR $OLDR; rb_run verify-wrong-current verify $INVX d4RbFixture
  [ $RC = 1 ] && has "$OUT" "STOP current is releases/$NEWR, not the rollback target" && [ "$NC" = 0 ] && [ "$L1" = "$L0" ]
  need "verify with current -> $NEWR: exit 1, 'STOP current is releases/$NEWR, not the rollback target', zero node calls, links unchanged" $?
  rb_links $OLDR $NEWR; rb_run verify-wrong-build verify $INVX WrongBuild
  [ $RC = 1 ] && has "$OUT" "STOP WrongBuild is not the BUILD_ID of the rolled-back-from release" && has "$OUT" "BUILD_ID d4RbFixture" && [ "$NC" = 0 ] && [ "$L1" = "$L0" ]
  need "verify with current -> $OLDR previous -> $NEWR and BUILD_ID WrongBuild: exit 1, 'is not the BUILD_ID of the rolled-back-from release' (previous's is d4RbFixture), zero node calls" $?
  [ -z "$(ls -d /tmp/r1-tools.* 2> /dev/null)" ]; need "at the end: no /tmp/r1-tools.* directory" $?
  X="links on a drifted checkout (HEAD at CAND, then at OLD): TOOLS BOUND,node ran /tmp/r1-tools.*/deploy/release.mjs verify $OLDR,never DRIFTED-TOOL-RAN,never the checkout's release.mjs,/tmp/r1-tools.* removed,links unchanged unless the gate admitted; missing target=STOP exit 1 no node call; verify wrong current=STOP; verify wrong BUILD_ID=STOP";;
op-p2-fetch)           # ASTRA R1 (2 Dec 2026), MED 1: P2's `git fetch origin` failure. main calls `p2_checks ... || exit 1`, where errexit is OFF, so before the
                       # fix a failed fetch was ignored and a CACHED refs/remotes/origin/main equal to PREP passed the drift check. Driven through the real
                       # caller (the whole script, operator form `bash -s -- PREP HOLD_ID < script`, as arm, hostname afldb-prod) on FIXTURE-dated copies
                       # (only the SITTING_DATE literal and a line-2 banner differ; asserted with diff), inside an ACTIVE r12 hold (afldb_lease runs before
                       # the fetch, so without a hold the run would stop before the point under test). The checkout is a bundle clone reset to OLD on main
                       # (a valid P2 start state; never CAND, which would make "HEAD unchanged" vacuous). Cases: (u) the SHIPPED bytes with an unavailable
                       # remote (origin -> a path that does not exist; refs/remotes/origin/main still = PREP): STOP, exit 1, nothing changed, zero node
                       # calls; (t) TEETH: the PREVIOUS bytes (r1-p2-ff-r2.sh = git show 59a39c200f6e2f0909dc23ac2a845af12eecf8e9 of the packet's
                       # r1-p2-ff.sh, the SREV4 re-pin r2 bytes before the guard) on the same setup: the defect is real (fetch ignored, `origin/main =
                       # PREP` and `PASS CAND is an ancestor of origin/main` printed, fast-forward attempted), exit, `P2 RESULT PASS` and HEAD are RECORDED;
                       # (s) the SHIPPED bytes with origin = the bundle (the success control): p2_checks passes and the checkout reaches CAND.
                       # `P2 RESULT PASS` is RECORDED, not required, in (t) and (s): main ends with `release.mjs status` WITHOUT --no-live. CAND's
                       # cmdStatus (deploy/release.mjs:1638) then reads the service through `systemctl show -p MainPID` (serviceRelease, :1192) and
                       # probes /api/health, and this container has no systemd, no afldb service and no listener, so that status cannot exit 0 here
                       # (systemctl absent: spawnSync ENOENT is thrown by runQuiet, :644; or no MainPID: `has no MainPID` is a problem, :1724 prints
                       # STATUS FAIL and returns 1). errexit then ends the script before `P2 RESULT PASS`. Not run, so not confirmed: the exit code of
                       # status in this image is an assumption read from the code. The release root is still built (op_root) so status gets as far as it can.
  inval "fixture: E1"; E1=$(epoch)
  op_fixture; op_clone; d4_tool; op_root; lit_state
  ZA=$(TZ=Australia/Melbourne date +%Z); SD=$(TZ=Australia/Melbourne date +%F)
  [ "$ZA" = AEDT ] || [ "$ZA" = AEST ]; need "tz data: TZ=Australia/Melbourne reads AEDT or AEST (it reads '$ZA'; without tzdata r1_sitting_date admits no date at all)" $?
  RE='^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'; [[ $SD =~ $RE ]]; need "today's Australia/Melbourne date '$SD' is a YYYY-MM-DD the P2 date check accepts" $?
  [ "$(grep -c "^SITTING_DATE='$SLV'" $IN/r1-p2-ff.sh)" = 1 ] && [ "$(grep -c '^SITTING_DATE=' $IN/r1-p2-ff.sh)" = 1 ] && [ "$(grep -c "^SITTING_DATE='PENDING'" $IN/r1-p2-ff-r2.sh)" = 1 ]
  need "the shipped P2 ('$SLV') and the previous (SREV4) P2 (PENDING) each carry exactly one top-level SITTING_DATE line" $?
  [ "$(grep -cF 'git fetch origin || {' $IN/r1-p2-ff.sh)" = 1 ] && [ "$(grep -c '^  git fetch origin$' $IN/r1-p2-ff.sh)" = 0 ] \
    && [ "$(grep -c '^  git fetch origin$' $IN/r1-p2-ff-r2.sh)" = 1 ] && [ "$(grep -cF 'git fetch origin ||' $IN/r1-p2-ff-r2.sh)" = 0 ]
  need "the shipped P2 guards its git fetch origin (|| { ...; return 1; }) and the previous bytes run a bare, unguarded git fetch origin" $?
  for pr in "$IN/r1-p2-ff.sh|$OPP2" "$IN/r1-p2-ff-r2.sh|$OPP2R2"; do
    IFS='|' read -r src dst <<< "$pr"
    sed -e "s/^SITTING_DATE='[^']*'.*\$/SITTING_DATE='$SD'   # FIXTURE-NOT-APPROVED/" -e "1a $OPBAN" $src > $dst && chmod 0644 $dst || { echo "STOP fixture P2 $src"; exit 1; }
    fx_check "P2 fixture of ${src##*/}" $src $dst 1
  done
  gc checkout -q main && gc reset -q --hard $OPOLD; p2_clean_old "setup"
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ -n "$H" ]; need "hold ACTIVE ($H): the lease P2 takes before its fetch exists" $?
  # (u) the unavailable remote, SHIPPED bytes
  gc remote set-url origin $OPNR
  [ "$(gc remote get-url origin)" = $OPNR ] && [ ! -e $OPNR ]; need "(u) setup: origin is $OPNR, which does not exist" $?
  o=$(gc fetch origin 2>&1); rc=$?; L CHECK "(u) setup: git fetch origin as arm: exit $rc, output [$(tr '\n' '|' <<< "$o")]"
  [ $rc != 0 ] && [ "$(gc rev-parse refs/remotes/origin/main)" = $OPPREP ] && [ "$(gc rev-parse HEAD)" = $OPOLD ]
  need "(u) setup: git fetch origin FAILS (exit $rc) and the cached refs/remotes/origin/main still equals PREP ${OPPREP:0:8} (the stale value the old code compared)" $?
  p2case u $OPP2
  [ $RC = 1 ]; need "(u) fixed bytes: exit 1" $?
  has "$OUT" "STOP git fetch origin failed (exit"; need "(u) the output has 'STOP git fetch origin failed (exit'" $?
  ! has "$OUT" "P2 RESULT PASS"; need "(u) no 'P2 RESULT PASS'" $?
  ! has "$OUT" "PASS CAND is an ancestor of origin/main" && ! grep -qF 'origin/main = ' <<< "$OUT"; need "(u) no 'PASS CAND is an ancestor of origin/main' line and no 'origin/main = ' line (the cached ref was never read)" $?
  has "$OUT" "LEASE ACTIVE (start): hold-id=$H" && has "$OUT" "PASS sitting date $SD = today (Australia/Melbourne, $ZA)" && has "$OUT" "PASS start checkout $OPOLD on main"
  need "(u) the run reached the fetch inside the lease: 'PASS sitting date', 'LEASE ACTIVE (start): hold-id=$H' and 'PASS start checkout $OPOLD on main' are printed" $?
  [ "$H1" = "$H0" ] && [ "$H0" = $OPOLD ]; need "(u) HEAD is unchanged (OLD ${OPOLD:0:8})" $?
  [ "$O1" = "$O0" ] && [ "$O0" = $OPPREP ]; need "(u) refs/remotes/origin/main is unchanged (PREP ${OPPREP:0:8})" $?
  [ "$S1" = "$S0" ]; need "(u) git status --porcelain --untracked-files=all hash is unchanged ($S1)" $?
  [ "$NC" = 0 ]; need "(u) zero node calls (/srv/op-node.log is empty)" $?
  # (t) TEETH: the PREVIOUS bytes on the same setup
  p2_clean_old "(t) setup"; [ "$(gc remote get-url origin)" = $OPNR ]; need "(t) setup: origin is still $OPNR" $?
  p2case t $OPP2R2; TRC=$RC; TH1=$H1; TNC=$NC
  ! has "$OUT" "STOP git fetch origin failed"; need "(t) previous bytes: no 'STOP git fetch origin failed' (the guard is absent)" $?
  has "$OUT" "fatal:"; need "(t) the fetch really failed in this run (git printed a 'fatal:' line)" $?
  has "$OUT" "origin/main = $OPPREP"; need "(t) the defect: the previous bytes print 'origin/main = $OPPREP' although the fetch failed (the CACHED ref was read)" $?
  has "$OUT" "PASS CAND is an ancestor of origin/main"; need "(t) the defect: the previous bytes print 'PASS CAND is an ancestor of origin/main' on the cached ref" $?
  TP=$(has "$OUT" "P2 RESULT PASS" && echo YES || echo no)
  L REAL "RECORD (t): previous bytes, unavailable remote: exit $TRC; printed P2 RESULT PASS: $TP; HEAD after ${TH1:0:8} (CAND is ${OPCAND:0:8}, OLD is ${OPOLD:0:8}); node calls $TNC; last 6 lines: $(tail -n 6 <<< "$OUT" | tr '\n' '|')"
  gc reset -q --hard $OPOLD; p2_clean_old "(t) restore"
  # (s) the success control: SHIPPED bytes, origin = the bundle
  gc remote set-url origin $OPBUN; [ "$(gc remote get-url origin)" = $OPBUN ] && [ -s $OPBUN ]; need "(s) setup: origin is the bundle $OPBUN" $?
  p2case s $OPP2; SRC=$RC; SH1=$H1; SNC=$NC
  ! has "$OUT" "STOP git fetch origin failed"; need "(s) no 'STOP git fetch origin failed' (the guard does not trip on a good remote)" $?
  has "$OUT" "origin/main = $OPPREP"; need "(s) the output has 'origin/main = $OPPREP'" $?
  has "$OUT" "PASS CAND is an ancestor of origin/main"; need "(s) the output has 'PASS CAND is an ancestor of origin/main'" $?
  has "$OUT" "PASS checkout HEAD = CAND $OPCAND"; need "(s) the output has 'PASS checkout HEAD = CAND $OPCAND'" $?
  has "$OUT" "LEASE ACTIVE (before-ff): hold-id=$H"; need "(s) the pre-fast-forward lease re-check passed ('LEASE ACTIVE (before-ff)')" $?
  [ "$H1" = $OPCAND ] && [ "$O1" = $OPPREP ]; need "(s) HEAD is CAND ${OPCAND:0:8} afterwards (was OLD) and refs/remotes/origin/main = PREP" $?
  SP=$(has "$OUT" "P2 RESULT PASS" && echo YES || echo no)
  L REAL "RECORD (s): shipped bytes, bundle remote: exit $SRC; printed P2 RESULT PASS: $SP (release.mjs status has no systemd here, see the scenario comment); node calls $SNC; last 6 lines: $(tail -n 6 <<< "$OUT" | tr '\n' '|')"
  ln_none
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none; no_record; lock_free
  X="tz AEDT/AEST,fixture copies = shipped/previous P2 +2/-1 lines,(u) fixed bytes+unavailable remote=exit 1 'STOP git fetch origin failed',no 'origin/main = ',no P2 RESULT PASS,HEAD OLD/origin-main PREP/status unchanged,zero node calls,LEASE ACTIVE reached;(t) previous bytes=guard absent, 'origin/main = PREP' and 'PASS CAND is an ancestor' printed (exit $TRC,P2 RESULT PASS=$TP,HEAD after ${TH1:0:8}),restored to clean OLD;(s) bundle remote=origin/main = PREP,PASS CAND ancestor,PASS checkout HEAD = CAND,HEAD CAND (exit $SRC,P2 RESULT PASS=$SP)";;
p4-sitting-date)       # ASTRA R1 (2 Dec 2026), R2-008: the NEW r1-p4-gate-promote.sh refuses to run on any day but the date of CUTOFF_LOCAL, BEFORE the checkout check
                       # and the use lease. The shipped literals are CUTOFF_LOCAL='PENDING' and RESTART_BY_LOCAL='PENDING' (p4-script-negatives proves the PENDING
                       # STOP and is unchanged); here FIXTURE-dated copies change ONLY those two literals (plus a line-2 banner; asserted with diff). (i) cutoff
                       # TOMORROW and (ii) cutoff YESTERDAY (Australia/Melbourne): exit 1 on the sitting-date STOP, before any lease, checkout or link read;
                       # (iii) the positive control, cutoff TODAY: `PASS sitting date` is printed, then the run stops later (/home/arm/projects/afldb is not a git
                       # repository, so r1_at_cand STOPs) with still no lease and no node call. The dates come from TZ=Australia/Melbourne GNU date once, at the
                       # start; a run that straddles Melbourne midnight can therefore fail (iii) or (i)/(ii): rerun it. Fixture copies live only in /srv.
  op_fixture; lit_state
  ZA=$(TZ=Australia/Melbourne date +%Z); SD=$(TZ=Australia/Melbourne date +%F)
  [ "$ZA" = AEDT ] || [ "$ZA" = AEST ]; need "tz data: TZ=Australia/Melbourne reads AEDT or AEST (it reads '$ZA'; without tzdata every date check STOPs and these cases prove nothing)" $?
  NOON=$(TZ=Australia/Melbourne date -d "$SD 12:00" +%s); TM=$(TZ=Australia/Melbourne date -d "@$((NOON + 86400))" +%F); YD=$(TZ=Australia/Melbourne date -d "@$((NOON - 86400))" +%F)
  L FIXTURE "Australia/Melbourne: yesterday $YD, today $SD ($ZA), tomorrow $TM"
  DRE='^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
  [[ $SD =~ $DRE && $TM =~ $DRE && $YD =~ $DRE && $TM != "$SD" && $YD != "$SD" && $TM != "$YD" ]]
  need "yesterday, today and tomorrow are three distinct YYYY-MM-DD dates" $?
  [ "$(grep -c "^CUTOFF_LOCAL='$CUV'" $IN/r1-p4-gate-promote.sh)" = 1 ] && [ "$(grep -c "^RESTART_BY_LOCAL='$RBV'" $IN/r1-p4-gate-promote.sh)" = 1 ] \
    && [ "$(grep -c '^CUTOFF_LOCAL=' $IN/r1-p4-gate-promote.sh)" = 1 ] && [ "$(grep -c '^RESTART_BY_LOCAL=' $IN/r1-p4-gate-promote.sh)" = 1 ] \
    && [ "$(grep -cF 'r1_sitting_date "${CUTOFF_LOCAL%% *}" ||' $IN/r1-p4-gate-promote.sh)" = 1 ]
  need "the shipped P4 has one top-level CUTOFF_LOCAL='$CUV', one RESTART_BY_LOCAL='$RBV' and the r1_sitting_date \"\${CUTOFF_LOCAL%% *}\" gate" $?
  p4mk() { # LABEL CUTOFF RESTART: /srv/op-p4-fixture-LABEL.sh
    sed -e "s/^CUTOFF_LOCAL='[^']*'.*\$/CUTOFF_LOCAL='$2'   # FIXTURE-NOT-APPROVED/" -e "s/^RESTART_BY_LOCAL='[^']*'.*\$/RESTART_BY_LOCAL='$3'   # FIXTURE-NOT-APPROVED/" -e "1a $OPBAN" \
      $IN/r1-p4-gate-promote.sh > $P4F-$1.sh && chmod 0644 $P4F-$1.sh || { echo "STOP fixture P4 $1"; exit 1; }
    fx_check "P4 fixture $1 (cutoff '$2', restart '$3')" $IN/r1-p4-gate-promote.sh $P4F-$1.sh 2
  }
  p4run() { : > $OPLOG; run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- 3439bb3f3c5e-d4P4Fixture 0123456789abcdef < $P4F-$1.sh"; NC=$(grep -c '' $OPLOG); }   # LABEL; sets OUT RC NC
  p4untouched() { # LABEL: no lease, no host-gate or promote step, links and events.log unchanged, zero node calls
    ! has "$OUT" LEASE && [ ! -e /run/afldb-access ] && [ -z "$(lessees)" ]; need "$1: no use lease was taken: no LEASE line, no /run/afldb-access, no lessee" $?
    ! has "$OUT" "== R1 P4 host-gate" && ! has "$OUT" "== R1 P4 promote"; need "$1: neither the host-gate nor the promote step was reached" $?
    [ "$(readlink $OPROOT/current) $(readlink $OPROOT/previous)" = "$LK0" ] && [ ! -e $OPROOT/events.log ]; need "$1: links unchanged and no events.log written ($LK0)" $?
    [ "$NC" = 0 ]; need "$1: zero node calls (/srv/op-node.log is empty)" $?
  }
  asarm /usr/bin/bash -c "mkdir -p $OPROOT/releases && ln -s releases/d4-cur $OPROOT/current && ln -s releases/d4-prev $OPROOT/previous" || { echo "STOP fixture links"; exit 1; }
  LK0="$(readlink $OPROOT/current) $(readlink $OPROOT/previous)"; [ ! -e /run/afldb-access ]; need "before: no /run/afldb-access (no hold, no use lease) on this boot" $?
  # (i) tomorrow, (ii) yesterday: refused on the date
  for c in "i-tomorrow|$TM|tomorrow" "ii-yesterday|$YD|yesterday"; do
    IFS='|' read -r lbl dt nm <<< "$c"
    p4mk $lbl "$dt 23:50" "$dt 23:55"; p4run $lbl
    [ $RC = 1 ]; need "($lbl) cutoff $nm ($dt 23:50): exit 1" $?
    has "$OUT" "STOP today is $SD (Australia/Melbourne), not the approved sitting date $dt"; need "($lbl) the output has 'STOP today is $SD (Australia/Melbourne), not the approved sitting date $dt'" $?
    has "$OUT" "STOP P4 runs only on the approved sitting date"; need "($lbl) the output has 'STOP P4 runs only on the approved sitting date'" $?
    ! has "$OUT" "PASS sitting date" && ! has "$OUT" "PASS checkout" && ! grep -qE '^STOP (cannot read HEAD|checkout)' <<< "$OUT"
    need "($lbl) no 'PASS sitting date' and no 'PASS checkout' line, and the checkout check was never reached (no 'STOP cannot read HEAD' / 'STOP checkout' line)" $?
    p4untouched "($lbl)"
  done
  # (iii) positive control: cutoff today
  p4mk iii-today "$SD 23:50" "$SD 23:55"; p4run iii-today
  [ $RC = 1 ]; need "(iii-today) cutoff today ($SD 23:50): exit 1 (the run stops later: the checkout is not a git repository)" $?
  has "$OUT" "PASS sitting date $SD = today (Australia/Melbourne, $ZA)"; need "(iii-today) the output has 'PASS sitting date $SD = today (Australia/Melbourne, $ZA)'" $?
  LD=$(grep -n '^PASS sitting date' <<< "$OUT" | head -n 1 | cut -d: -f1); LS=$(grep -nE '^STOP (cannot read HEAD|checkout)' <<< "$OUT" | head -n 1 | cut -d: -f1)
  [ -n "$LD" ] && [ -n "$LS" ] && [ "$LD" -lt "$LS" ]; need "(iii-today) order: 'PASS sitting date' (output line ${LD:-none}) comes before the first 'STOP cannot read HEAD' / 'STOP checkout' line (output line ${LS:-none})" $?
  ! has "$OUT" "STOP today is" && ! has "$OUT" "STOP P4 runs only on the approved sitting date" && ! has "$OUT" "PASS checkout"; need "(iii-today) no sitting-date STOP line and no 'PASS checkout' line" $?
  L REAL "RECORD (iii-today): exit $RC; last 4 lines: $(tail -n 4 <<< "$OUT" | tr '\n' '|')"
  p4untouched "(iii-today)"
  X="tz AEDT/AEST,fixture copies = shipped P4 +3/-2 lines (only the two literals),(i) cutoff tomorrow=exit 1 STOP today is X not the approved sitting date,(ii) cutoff yesterday=same,both before the checkout check/lease/links/node,(iii) cutoff today=PASS sitting date then STOP at the checkout (exit 1),still no lease,no node call,links and events.log unchanged";;
op-clock)              # DATED PACKET (2 Dec 2026): the SHIPPED P1, P2, P3 and r1-rawhead.sh (nothing copied, nothing re-dated) run in operator form under a FAKE CLOCK (the date
                       # shim, header item 7). PENDING branch: the shim is proved effective, and a fake clock at an ordinary date cannot open the PENDING gate (every script
                       # STOPs on `STOP sitting date PENDING`, no lease, no node call). DATED branch: with the clock at the sitting date SL the four scripts pass the date gate
                       # (their own `== R1 ... <time>` banner reads the fake instant) and reach their next gate: P1 the start-checkout gate (no git repository: STOP cannot read
                       # HEAD; then, on a clean OLD checkout, PASS start checkout and a node call); P2 the lease, then p2_checks (the MATCHING PREP d28d7160 passes every check and
                       # fast-forwards to exactly CAND; the STALE PREP 1175f212 STOPs `unexpected remote drift`, HEAD unchanged); P3 the lease, then r1_at_cand (OLD: STOP not CAND, no
                       # build, no tmux); rawhead baseline its first read. At SL-1 day and SL+1 day (and the midnight edges to the millisecond: SL 00:00:00.000 and SL 23:59:59.999
                       # pass, SL-1 23:59:59.000 and .999 and SL+1 00:00:00.000 STOP) the gate refuses before any lease, node call or git call.
  op_fixture; clk_setup; lit_state; clk_control; clk_stage
  if [ $DATED = 0 ]; then
    FM=$(fk "2026-12-16 10:45:00" 0)
    for c in "p1 $OPPREP" "p2 $OPPREP 0123456789abcdef" "p3 0123456789abcdef" "rh baseline none"; do
      read -r lbl args <<< "$c"; clrun "pending-$lbl" $FM /srv/op-clk-$lbl.sh $args
      [ $RC = 1 ] && has "$OUT" "STOP sitting date PENDING"; need "pending-$lbl: under the fake clock (2026-12-16 10:45) the PENDING literal still STOPs: exit 1, 'STOP sitting date PENDING'" $?
      ! has "$OUT" "PASS sitting date" && ! has "$OUT" LEASE && [ "$NC" = 0 ]; need "pending-$lbl: no PASS line, no LEASE line, zero node calls" $?
    done
    X="fake-clock shim effective (reads the fake instant; passes -d through; real clock without it),PENDING branch: P1/P2/P3/rawhead-baseline STOP 'STOP sitting date PENDING' under a fake clock too,no lease,zero node calls"
  else
    ZA=$(TZ=Australia/Melbourne date -d "$SLV 12:00" +%Z); SLm=$(dshift "$SLV" -1); SLp=$(dshift "$SLV" 1)
    [ "$ZA" = AEDT ] || [ "$ZA" = AEST ]; need "tz data: TZ=Australia/Melbourne reads AEDT or AEST on $SLV (it reads '$ZA')" $?
    [ "$SLp" = "$(nextday_awk "$SLV")" ] && [ "$(nextday_awk "$SLm")" = "$SLV" ] && [ "$SLm" != "$SLV" ] && [ "$SLp" != "$SLV" ]; need "the day before ($SLm) and the day after ($SLp) the sitting date $SLV: GNU date agrees with plain arithmetic" $?
    CA=$(fk "$SLV 00:00:00" 0); CB=$(fk "$SLV 10:45:00" 0); CC=$(fk "$SLV 23:59:59" 999)
    STOPS=("S1-eve-23:59:59.000|$(fk "$SLm 23:59:59" 0)" "S2-eve-23:59:59.999|$(fk "$SLm 23:59:59" 999)" "S3-day-before-10:45|$(fk "$SLm 10:45:00" 0)" "S4-next-00:00:00.000|$(fk "$SLp 00:00:00" 0)" "S5-next-morning-10:45|$(fk "$SLp 10:45:00" 0)")
    # (1) P1 at the sitting date: SL 00:00:00.000, 10:45, 23:59:59.999 pass the date gate and stop at the start-checkout gate (the checkout directory is not a git repository)
    for c in "A-00:00:00.000|$CA" "B-10:45:00|$CB" "C-23:59:59.999|$CC"; do IFS='|' read -r k ms <<< "$c"
      clrun "p1-$k" $ms /srv/op-clk-p1.sh $OPPREP; g_pass "p1-$k" $ms P1
      [ $RC = 1 ] && has "$OUT" "STOP cannot read HEAD in $OPCHK" && ! has "$OUT" "PASS start checkout" && [ "$NC" = 0 ]
      need "p1-$k: the next gate: the start-checkout gate STOPs (exit 1, 'STOP cannot read HEAD in $OPCHK'), no PASS start checkout, zero node calls" $?
    done
    # (2) every script at SL-1 (23:59:59.000, 23:59:59.999, 10:45) and SL+1 (00:00:00.000, 10:45): the date gate refuses before any lease, node call or git call
    for c in "p1|$OPPREP" "p2|$OPPREP 0123456789abcdef" "p3|0123456789abcdef" "rh|baseline none"; do IFS='|' read -r lbl args <<< "$c"
      for s in "${STOPS[@]}"; do IFS='|' read -r k ms <<< "$s"; clrun "$lbl-$k" $ms /srv/op-clk-$lbl.sh $args; g_stop "$lbl-$k" $ms; done
    done
    [ ! -e /run/afldb-access ]; need "no /run/afldb-access exists after the refused runs (no lease was taken)" $?
    # (3) the checkout, the hold and the release root for P2, P3 and the P1 positive control
    op_clone; d4_tool; op_root; inval "fixture: E1"; E1=$(epoch)
    gc checkout -q main && gc reset -q --hard $OPOLD; p2_clean_old "setup"
    hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ -n "$H" ]; need "hold ACTIVE ($H): the lease P2 and P3 take after the date gate" $?
    G0=$(gstate)
    for s in "${STOPS[@]}"; do IFS='|' read -r k ms <<< "$s"; clrun "p2-$k" $ms /srv/op-clk-p2.sh $OPPREP $H; g_stop "p2-$k" $ms; done
    for s in "${STOPS[@]}"; do IFS='|' read -r k ms <<< "$s"; clrun "p3-$k" $ms /srv/op-clk-p3.sh $H; g_stop "p3-$k" $ms; done
    [ "$(gstate)" = "$G0" ] && [ "$(gc rev-parse HEAD)" = $OPOLD ]; need "after every refused P2 and P3 run (a live hold present) HEAD is still OLD ${OPOLD:0:8} and git status is unchanged" $?
    # (4) P2 with the STALE PREP d28d7160 (CAND5 re-pin; was 1175f212) at the sitting date: through the date gate and the lease, then the unchanged drift refusal
    PRE7=d28d716007e681a3d13329fa27672fd068416b9c
    clrun p2-stale-B $CB /srv/op-clk-p2.sh $PRE7 $H; g_pass p2-stale-B $CB P2
    [ $RC = 1 ]; need "p2-stale-B: exit 1" $?
    has "$OUT" "LEASE ACTIVE (start): hold-id=$H" && has "$OUT" "PASS start checkout $OPOLD on main" && has "$OUT" "origin/main = $OPPREP"; need "p2-stale-B: past the date gate it took the lease, passed the start checkout and read origin/main = $OPPREP" $?
    has "$OUT" "STOP unexpected remote drift: origin/main is $OPPREP, the approved pin is $PRE7"; need "p2-stale-B: STOP unexpected remote drift: origin/main is $OPPREP, the approved pin is $PRE7" $?
    ! has "$OUT" "PASS CAND is an ancestor" && ! has "$OUT" "P2 RESULT PASS"; need "p2-stale-B: no ancestry PASS and no P2 RESULT PASS" $?
    [ "$(gstate)" = "$G0" ] && [ "$NC" = 0 ]; need "p2-stale-B: HEAD (OLD) and git status unchanged, zero node calls" $?
    # (5) P3 at the sitting date, checkout at OLD: the date gate, the TC guard, the lease, then r1_at_cand STOPs (never a build)
    clrun p3-B $CB /srv/op-clk-p3.sh $H; g_pass p3-B $CB P3
    [ $RC = 1 ] && has "$OUT" "LEASE ACTIVE (start): hold-id=$H" && has "$OUT" "STOP checkout HEAD $OPOLD is not CAND $OPCAND"; need "p3-B: the lease is taken, then 'STOP checkout HEAD $OPOLD is not CAND $OPCAND' (exit 1)" $?
    ! has "$OUT" "tmux" && [ -z "$(ls /home/arm/r1-build-* 2> /dev/null)" ] && [ "$NC" = 0 ] && [ "$(gstate)" = "$G0" ]; need "p3-B: no tmux, no build log or file under /home/arm, zero node calls, HEAD and git status unchanged" $?
    # (6) rawhead baseline at the sitting date: the gate, then its first read (this checkout has no .env): non-zero, no baseline file
    clrun rh-B $CB /srv/op-clk-rh.sh baseline none; g_pass rh-B $CB "rawhead baseline"
    [ $RC != 0 ] && [ -z "$(ls /home/arm/r1-rawhead-baseline-* 2> /dev/null)" ] && [ "$NC" = 0 ]; need "rh-B: past the gate it stops on the missing .env (exit $RC), writes no baseline file, zero node calls" $?
    # (7) P1 positive control: clean OLD on main, links as P1 expects: the start-checkout gate PASSES and the first node call is made
    rb_links $OLDR $PREVR; [ -z "$(gc status --porcelain --untracked-files=all)" ]; need "setup: clean OLD, links current=$OLDR previous=$PREVR" $?
    clrun p1-clean-OLD $CB /srv/op-clk-p1.sh $OPPREP; g_pass p1-clean-OLD $CB P1
    has "$OUT" "PASS start checkout $OPOLD on main"; need "p1-clean-OLD: PASS start checkout $OPOLD on main (the gate after the date gate)" $?
    [ "$NC" -gt 0 ] && [ "$(gstate)" = "$G0" ]; need "p1-clean-OLD: P1 reached a node call ($NC) and is read-only here (HEAD and git status unchanged)" $?
    L REAL "RECORD p1-clean-OLD: exit $RC; node calls $NC; last 3 lines: $(tail -n 3 <<< "$OUT" | tr '\n' '|')"
    # (8) P2 with the MATCHING PREP d28d7160 at the sitting date: every check, then the fast-forward to exactly CAND
    clrun p2-match-B $CB /srv/op-clk-p2.sh $OPPREP $H; g_pass p2-match-B $CB P2
    has "$OUT" "LEASE ACTIVE (start): hold-id=$H" && has "$OUT" "origin/main = $OPPREP" && has "$OUT" "PASS CAND is an ancestor of origin/main"; need "p2-match-B: lease taken, origin/main = $OPPREP, PASS CAND is an ancestor of origin/main" $?
    has "$OUT" "LEASE ACTIVE (before-ff): hold-id=$H" && has "$OUT" "PASS checkout HEAD = CAND $OPCAND"; need "p2-match-B: the pre-fast-forward lease re-check passed and 'PASS checkout HEAD = CAND $OPCAND' is printed" $?
    ! has "$OUT" "STOP unexpected remote drift"; need "p2-match-B: no drift STOP with the matching PREP" $?
    [ "$(gc rev-parse HEAD)" = $OPCAND ] && [ -z "$(gc status --porcelain --untracked-files=all)" ]; need "p2-match-B: HEAD is exactly CAND ${OPCAND:0:8} (was OLD, never PREP ${OPPREP:0:8}) and the checkout is clean" $?
    L REAL "RECORD p2-match-B: exit $RC; printed P2 RESULT PASS: $(has "$OUT" "P2 RESULT PASS" && echo YES || echo no) (release.mjs status has no systemd here); node calls $NC; last 4 lines: $(tail -n 4 <<< "$OUT" | tr '\n' '|')"
    ln_none
    hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none; no_record; lock_free
    X="DATED $SLV: fake clock effective; P1/P2/P3/rawhead-baseline pass the date gate at SL (00:00:00.000, 10:45, 23:59:59.999; own timestamp reads the fake instant) and reach their next gate,STOP at SL-1 (23:59:59.000, 23:59:59.999, 10:45) and SL+1 (00:00:00.000, 10:45) before any lease/node/git call,P2 matching PREP=HEAD CAND,stale PREP=STOP unexpected remote drift (HEAD OLD),P3=lease then STOP not CAND,P1 clean OLD=PASS start checkout"
  fi;;
op-p4-clock)           # DATED PACKET (2 Dec 2026): the SHIPPED r1-p4-gate-promote.sh under the fake clock at the sitting date SL (cutoff and restart read from the shipped literals; 2 Dec: SL 22:00, SL 22:05). Whole script in
                       # operator form as arm inside an ACTIVE r12 hold, the checkout clean at CAND, the links at current=7d92042f previous=c8d4202a: at CU - 1 ms and CU
                       # the cutoff check PERMITS (the run reaches `== R1 P4 host-gate`; what the container's host gate then does is recorded, never required, and the links must be
                       # unchanged); at CU + 1 ms and CU + 60 s it STOPs `past the promotion cutoff` before the host gate, links unchanged; at SL-1 and SL+1 the sitting-date gate
                       # STOPs before the lease. The same four instants are run at library level (R1_LIB_ONLY=1: p4_cutoff of both literals, NOW_MS = the shimmed `date +%s%3N`,
                       # p4_before_cutoff), and restart - cutoff is 300 s. PENDING branch: the shim control and the PENDING STOP under a fake clock only.
  op_fixture; clk_setup; lit_state; clk_control; clk_stage
  install -m 0644 $IN/r1-p4-gate-promote.sh $P4S || { echo "STOP staging P4"; exit 1; }
  if [ $DATED = 0 ]; then
    clrun pending-p4 $(fk "2026-12-16 11:30:00" 0) /srv/op-clk-p4.sh 3439bb3f3c5e-d4P4Fixture 0123456789abcdef
    [ $RC = 1 ] && has "$OUT" "STOP promotion cutoff PENDING"; need "pending-p4: under the fake clock the PENDING cutoff still STOPs: exit 1, 'STOP promotion cutoff PENDING'" $?
    ! has "$OUT" LEASE && [ ! -e /run/afldb-access ] && [ "$NC" = 0 ]; need "pending-p4: no lease, no /run/afldb-access, zero node calls" $?
    X="fake-clock shim effective,PENDING branch: P4 STOPs on the PENDING cutoff under a fake clock too (no lease, no node call)"
  else
    ZA=$(TZ=Australia/Melbourne date -d "$SLV 12:00" +%Z); SLm=$(dshift "$SLV" -1); SLp=$(dshift "$SLV" 1)
    [ "$ZA" = AEDT ] || [ "$ZA" = AEST ]; need "tz data: TZ=Australia/Melbourne reads AEDT or AEST on $SLV (it reads '$ZA')" $?
    CUE=$(TZ=Australia/Melbourne date -d "$CUV" +%s); RBE=$(TZ=Australia/Melbourne date -d "$RBV" +%s)   # the shipped literals (D-001: never assumed)
    [ $(( RBE - CUE )) = 300 ]; need "the restart deadline ($RBV) is 300 s (5 minutes) after the cutoff ($CUV); the P4 30-minute rule allows up to 1800 s" $?
    hms() { TZ=Australia/Melbourne date -d "@$1" +%T; }   # labels only
    BD=("$(hms $(( CUE - 1 ))).999|$(( CUE * 1000 - 1 ))|PERMITTED" "$(hms $CUE).000|$(( CUE * 1000 ))|PERMITTED" "$(hms $CUE).001|$(( CUE * 1000 + 1 ))|REFUSED" "$(hms $(( CUE + 60 ))).000|$(( (CUE + 60) * 1000 ))|REFUSED")
    cat > /srv/op-p4-lib.sh << 'LIB'
export R1_LIB_ONLY=1; . "$1"
c=$(p4_cutoff "$CUTOFF_LOCAL") || { echo "LIB CUTOFF-STOP $c"; exit 1; }
r=$(p4_cutoff "$RESTART_BY_LOCAL" "restart deadline") || { echo "LIB RESTART-STOP $r"; exit 1; }
NOW_MS=$(date +%s%3N)
if p4_before_cutoff "$c" "$NOW_MS"; then v=PERMITTED; else v=REFUSED; fi
echo "LIB cutoff=$c restart=$r diff=$((r - c)) now_ms=$NOW_MS verdict=$v"
LIB
    chmod 0644 /srv/op-p4-lib.sh
    for b in "${BD[@]}"; do IFS='|' read -r k ms v <<< "$b"
      run both asclk $ms /usr/bin/bash /srv/op-p4-lib.sh $P4S
      [ $RC = 0 ] && has "$OUT" "LIB cutoff=$CUE restart=$RBE diff=300 now_ms=$ms verdict=$v"; need "library level at $SLV $k: p4_cutoff of the shipped literals = $CUE and $RBE (diff 300), NOW_MS = the shimmed date +%s%3N = $ms, p4_before_cutoff -> $v" $?
    done
    op_clone; d4_tool; op_root; inval "fixture: E1"; E1=$(epoch)
    gc checkout -q main && gc reset -q --hard $OPCAND; [ "$(gc rev-parse HEAD)" = $OPCAND ] && [ -z "$(gc status --porcelain --untracked-files=all)" ]; need "setup: the checkout is clean CAND ${OPCAND:0:8}" $?
    rb_links $OLDR $PREVR; LK0=$(rbl); L FIXTURE "links before: $LK0"
    hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ -n "$H" ]; need "hold ACTIVE ($H): the lease P4 takes after the date, checkout and cutoff-shape checks" $?
    G0=$(gstate)
    for s in "11:00|$(fk "$SLm 11:00:00" 0)" "23:59:59.999|$(fk "$SLm 23:59:59" 999)" "00:00:00.000|$(fk "$SLp 00:00:00" 0)" "11:00|$(fk "$SLp 11:00:00" 0)"; do IFS='|' read -r k ms <<< "$s"
      clrun "p4-date-$(mdate $ms)-$k" $ms /srv/op-clk-p4.sh 3439bb3f3c5e-d4P4Fixture $H; g_stop "p4-date-$(mdate $ms)-$k" $ms
      has "$OUT" "STOP P4 runs only on the approved sitting date"; need "p4-date-$(mdate $ms)-$k: 'STOP P4 runs only on the approved sitting date'" $?
      [ "$(rbl)" = "$LK0" ] && [ "$(gstate)" = "$G0" ]; need "p4-date-$(mdate $ms)-$k: links and checkout unchanged" $?
    done
    for b in "${BD[@]}"; do IFS='|' read -r k ms v <<< "$b"
      clrun "p4-$k" $ms /srv/op-clk-p4.sh 3439bb3f3c5e-d4P4Fixture $H; g_pass "p4-$k" $ms ""
      has "$OUT" "PASS checkout HEAD = CAND $OPCAND" && has "$OUT" "LEASE ACTIVE (start): hold-id=$H"; need "p4-$k: past the date gate: PASS checkout HEAD = CAND, the lease is taken" $?
      if [ $v = PERMITTED ]; then
        has "$OUT" "== R1 P4 host-gate $(ISO $ms)" && ! has "$OUT" "STOP past the promotion cutoff"; need "p4-$k: the cutoff check PERMITS: '== R1 P4 host-gate $(ISO $ms)' is printed (the script's own timestamp reads the fake instant), no 'past the promotion cutoff' STOP" $?
        ! has "$OUT" "P4 RESULT PROMOTED" && [ "$(rbl)" = "$LK0" ]; need "p4-$k: nothing was promoted and the links are unchanged ($LK0)" $?
        L REAL "RECORD p4-$k: exit $RC (the host gate in this container decides); node calls $NC; last 3 lines: $(tail -n 3 <<< "$OUT" | tr '\n' '|')"
      else
        [ $RC = 1 ] && has "$OUT" "STOP past the promotion cutoff ($CUV Australia/Melbourne): do not promote; production unchanged; reschedule"; need "p4-$k: the cutoff check REFUSES: exit 1, 'STOP past the promotion cutoff ($CUV Australia/Melbourne): do not promote; production unchanged; reschedule'" $?
        ! has "$OUT" "== R1 P4 host-gate" && ! has "$OUT" "== R1 P4 promote" && [ "$NC" = 0 ]; need "p4-$k: the host-gate and promote steps were never reached, zero node calls" $?
        [ "$(rbl)" = "$LK0" ] && [ ! -e $OPROOT/events.log ]; need "p4-$k: links unchanged ($LK0) and no events.log written" $?
      fi
      [ "$(gstate)" = "$G0" ]; need "p4-$k: HEAD and git status unchanged" $?
    done
    ln_none
    hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none; no_record; lock_free
    X="DATED $CUV/$RBV (restart-cutoff=300 s): library+whole script: $(hms $(( CUE - 1 ))).999 and $(hms $CUE).000 PERMITTED (reach '== R1 P4 host-gate', links unchanged),$(hms $CUE).001 and $(hms $(( CUE + 60 ))).000 REFUSED 'STOP past the promotion cutoff' (host-gate never reached, links unchanged),SL-1/SL+1 STOP the sitting date before the lease"
  fi;;
*) echo "STOP unknown scenario $N"; exit 2;;
esac
[ -e "$ULK" ] && ln_none   # r12: no process holds the use lease at the end of any scenario
[ $OKS = 1 ] && echo "SCENARIO $N PASS expect=$X got=$X" || echo "SCENARIO $N FAIL expect=$X got=failed:$WHY"
