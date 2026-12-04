#!/usr/bin/env bash
# r7v-run-g0date.sh: a REDUCED COPY of r7v-run.sh at fb3250f7 (R7 verify-harness) for the FIXTURE full-PASS path of the G0 date proof (part 4).
# FIXTURE ONLY, REHEARSAL ONLY: streamanator containers, never production. It is r7v-run.sh with (1) every worktree read replaced by a git archive
# of <REV> (every byte sent comes from git objects of REV), (2) only scenario a (wrapper g0: G0a on the prod container, then G0b on the off-host
# container, FIXTURE qualification) kept, (3) the date gate parameterised: r7v-host-g0date.sh (a copy of r7v-host.sh) is sent in place of r7v-host.sh and
# also accepts R7V_GATE_DAY = today's Melbourne date, which this script sets, and the script refuses to run unless REV's g0-core.sh and wrapper regexes
# accept that day, (4) the DEV workspace under /mnt/ssd, (5) DEV ssh connections at least 9 s apart, the harness's own ProxyCommand connections
# included (a small spacer, px.sh, runs `docker exec -i <container> nc 127.0.0.1 22`), (6) a borrowed image (R7V_IMAGE) is never removed.
# Everything else (keys, known_hosts, rehearsal config, FIXTURE qualification, wcall, scenario a's judgment) is r7v-run.sh text, unchanged.
# Usage: R7V_IMAGE=<local r7v-sysd-* image on DEV> [G0DATE_LOGS=<abs dir>] [G0DATE_COMPARE_REV=<rev>] bash r7v-run-g0date.sh <REV> <RID>
#   REV must be a FIXTURE commit whose verify regexes also accept today's date (g0date-fixture-build.sh with G0DATE_EXTRA_DATE=<today>).
# Result lines: "SCENARIO a PASS|FAIL ...", the wrapper's "G0 PROD RESULT ..." lines, and "R7V G0DATE RESULT PASS|FAIL".
set -uo pipefail; export LC_ALL=C
[ $# = 2 ] && [ -n "$1" ] && [[ $2 =~ ^[a-z0-9]{2,16}$ ]] || { echo "usage: bash r7v-run-g0date.sh <REV> <RID: lowercase a-z0-9, 2-16 characters>"; exit 2; }
REV=$1; RID=$2; KEEPIMG=; [ -z "${R7V_IMAGE:-}" ] || KEEPIMG=--keep-image   # a borrowed image is never removed
SELFD=$(cd "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P) || exit 2; SELF=$SELFD/$(basename -- "${BASH_SOURCE[0]}")
TOP=$(git -C "$SELFD" rev-parse --show-toplevel) || { echo "STOP not inside a git worktree"; exit 2; }
REL=$(git -C "$SELFD" rev-parse --show-prefix)$(basename -- "$SELF")
COMMIT=$(git -C "$TOP" rev-parse --verify --quiet "$REV^{commit}") || { echo "STOP unknown revision $REV"; exit 2; }
GD=${REL%/*}
cmp -s <(git -C "$TOP" show "$COMMIT:$REL" 2> /dev/null) "$SELF" || { echo "STOP the running script differs from $COMMIT:$REL (or is not in it)"; exit 2; }
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
GATE_DAY=$(date -u -d '+11 hours' +%F)   # today in Australia/Melbourne (AEDT, UTC+11, until April 2027); the DEV host compares it with its own zone data
W0=$(mktemp -d) || exit 2; WT=$W0/wt; mkdir -p "$WT"
LOGS=${G0DATE_LOGS:-$W0/logs}; mkdir -p "$LOGS"
OLDG0=docs/v2/evidence/release-17822b29-20261124/scripts/r1-g0-dump.sh; OLDA2=docs/v2/evidence/backlog-20261121/r6-20261125/r6-pre-verify.sh
STATIC=(deploy/afldb-backup.service deploy/afldb-backup.timer
      deploy/afldb-backup-failed.service tools/maintenance/backup.sh
      deploy/release.mjs deploy/afldb-settle-failure-status.sh deploy/host-policy/needrestart-afldb-hold.conf
      deploy/host-policy/apt-52-afldb-unattended.conf tools/maintenance/scheduled-backup.sh
      docs/v2/evidence/backlog-20261121/kits/afldb-offhost-pull-daily.sh tools/maintenance/offhost-pull.sh
      docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/accept/afldb-gate-accept.sh "$OLDG0" "$OLDA2")
git -C "$TOP" archive "$COMMIT" -- "$R7/verify" "$R7/verify-harness" "$R7/backup" "${STATIC[@]}" | tar -x -C "$WT" || { echo "STOP git archive of the harness inputs at $COMMIT"; exit 2; }
HV=$WT/$R7/verify-harness
CALL=$WT/$R7/verify/afldb-verify-call.sh
WSSH=C:/Windows/System32/OpenSSH/ssh.exe; WKEYGEN=C:/Windows/System32/OpenSSH/ssh-keygen.exe
SUM=$LOGS/$RID-summary.log; : > "$SUM"
say() { printf '%s\n' "$*" | tee -a "$SUM"; }
BAD=0; res() { local s=$1; shift; say "SCENARIO $s $*"; case $* in PASS*) ;; *) BAD=$((BAD + 1));; esac; }

# ---- what is sent: git archive of REV, no worktree file
SENT=($(cd "$WT" && find "$R7/verify" "$R7/verify-harness" -type f ! -path "$R7/verify-harness/logs/*" | sort)
      $(cd "$WT" && find "$R7/backup" -type f | sort) "${STATIC[@]}")
HDR=$LOGS/$RID-inputs.log
G0RE=$(sed -n 's/^DAY=\${1:-}; \[\[ \$DAY =~ \(\^[^ ]*\$\) \]\].*$/\1/p' "$WT/$R7/verify/bundle/g0-core.sh" | head -n 1)
WRE=$(sed -n 's/^ *\[ \$# = 1 \] && \[\[ \$1 =~ \(\^[^ ]*\$\) \]\] || usage; D=\$1$/\1/p' "$CALL" | head -n 1)
[ -n "$G0RE" ] && [ -n "$WRE" ] && [[ $GATE_DAY =~ $G0RE && $GATE_DAY =~ $WRE ]] || { echo "STOP REV's G0 core ($G0RE) and wrapper ($WRE) do not both accept today's Melbourne date $GATE_DAY: build the fixture with G0DATE_EXTRA_DATE=$GATE_DAY"; rm -rf "$W0"; exit 2; }
BDIG=$(sha256sum < "$WT/$R7/verify/bundle/SHA256SUMS" | cut -c1-64)
{ echo "== r7v-run-g0date $RID $(date -u +%FT%TZ) workstation $(hostname) user $(id -un); REV $COMMIT; FIXTURE day (today, Melbourne) $GATE_DAY"
  echo "[HARNESS] regexes at REV: core $G0RE wrapper $WRE; bundle digest (the wrapper's BUNDLE_SHA) $BDIG"
  if [ -n "${G0DATE_COMPARE_REV:-}" ]; then CD=$(git -C "$TOP" show "$G0DATE_COMPARE_REV:$R7/verify/bundle/SHA256SUMS" | sha256sum | cut -c1-64)
    echo "[HARNESS] bundle digest at G0DATE_COMPARE_REV $G0DATE_COMPARE_REV: $CD ($([ "$CD" = "$BDIG" ] && echo SAME || echo "DIFFERS: this fixture is not the bytes of that revision"))"; fi
  echo "[HARNESS] inputs sent (sha256, git archive of REV):"; for f in "${SENT[@]}"; do echo "   $(sha256sum < "$WT/$f" | cut -c1-64)  $f"; done
} > "$HDR"
head -3 "$HDR" | cut -c1-260
bash "$WT/$R7/verify/build-sums.sh" --check | tee -a "$HDR" || { echo "STOP verify/ digests inconsistent (run build-sums.sh)"; exit 2; }

# ---- fresh test keys (Windows ssh-keygen: owner-only ACLs, as the Windows ssh client requires)
KD=$(mktemp -d); KDM=$(cygpath -m "$KD"); trap 'rm -rf "$KD"' EXIT
for k in verify other arm; do "$WKEYGEN" -q -t ed25519 -N '' -C "r7v-$RID-$k" -f "$KDM/$k" > /dev/null || { echo "STOP ssh-keygen"; exit 2; }; done
mkdir -p "$KD/stage/r7v-keys"; tr -d '\r' < "$KD/verify.pub" > "$KD/stage/r7v-keys/afldb_verify.pub"; tr -d '\r' < "$KD/arm.pub" > "$KD/stage/r7v-keys/arm_key.pub"
echo "$(date +%s)" > "$KD/last"
dev() { local n l rc; n=$(date +%s); l=$(cat "$KD/last" 2> /dev/null || echo 0); [ $((n - l)) -ge 9 ] || sleep $((9 - n + l)); date +%s > "$KD/last"
  ssh -o BatchMode=yes -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100 "$@"; rc=$?; date +%s > "$KD/last"; return $rc; }
# the harness's own ProxyCommand connections go through this spacer (DEV connections at least 9 s apart); the proxied bytes pass unchanged
printf '%s\n' '#!/usr/bin/env bash' 'T=$(dirname "$0")/last; n=$(date +%s); l=$(cat "$T" 2> /dev/null || echo 0)' '[ $((n - l)) -ge 9 ] || sleep $((9 - n + l)); date +%s > "$T"' \
  "exec C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes -i $(cygpath -m "$HOME/.ssh/afldb_dev") arm@10.0.40.100 docker exec -i \"\$1\" nc 127.0.0.1 22" > "$KD/px.sh"
echo "[HARNESS] fresh keys: verify $(cut -d' ' -f2 "$KD/verify.pub" | cut -c1-24)... other $(cut -d' ' -f2 "$KD/other.pub" | cut -c1-24)... arm $(cut -d' ' -f2 "$KD/arm.pub" | cut -c1-24)..." >> "$HDR"

# ---- streamanator workspace (under /mnt/ssd), containers; r7v-host-g0date.sh (a copy of r7v-host.sh, parameterised gate) replaces r7v-host.sh
WS=$(dev 'mktemp -d -p /mnt/ssd g0date-r7v-'"$RID"'.XXXXXX') || exit 1
echo "workspace $WS" | tee -a "$HDR"
mkdir -p "$KD/stage2/$R7/verify-harness" && git -C "$TOP" show "$COMMIT:$GD/r7v-host-g0date.sh" > "$KD/stage2/$R7/verify-harness/r7v-host.sh" || { echo "STOP r7v-host-g0date.sh is not in $COMMIT"; exit 2; }
tar -C "$WT" -cf - "${SENT[@]}" -C "$KD/stage" r7v-keys -C "$KD/stage2" docs | dev "mkdir -m 700 '$WS/fix' && tar -C '$WS/fix' -xf - && find '$WS/fix' -type f | wc -l" >> "$HDR"
HOSTSH="bash '$WS/fix/$R7/verify-harness/r7v-host.sh' '$WS' '$RID'"
cleanup() { # R7V_KEEP_CTRS=1 (development only): leave the containers and workspace for inspection; remove later with `... down`
  if [ "${R7V_KEEP_CTRS:-}" = 1 ]; then say "KEPT (development): containers and workspace $WS; remove with: $HOSTSH down"
  else dev "R7V_GATE_DAY=$GATE_DAY ${R7V_IMAGE:+R7V_IMAGE=$R7V_IMAGE }$HOSTSH down $KEEPIMG" 2>&1 | tee -a "$SUM"; fi; rm -rf "$KD" "$W0"; }
trap cleanup EXIT
SETUP=$LOGS/$RID-setup.log
dev "R7V_GATE_DAY=$GATE_DAY ${R7V_IMAGE:+R7V_IMAGE=$R7V_IMAGE }$HOSTSH up" > "$SETUP" 2>&1
grep -q '^R7V READY' "$SETUP" || { tail -30 "$SETUP"; say "STOP setup failed (see $SETUP)"; say "R7 VERIFY HARNESS RESULT FAIL"; exit 1; }
CA=$(sed -n 's/^R7V CTR prod //p' "$SETUP"); CB=$(sed -n 's/^R7V CTR offhost //p' "$SETUP"); DAY=$(sed -n 's/^R7V DAY //p' "$SETUP")
A2ARGS=$(sed -n 's/^.*\[HARNESS\] A2ARGS //p' "$SETUP")
{ echo "r7v-prod $(sed -n 's/^R7V HOSTKEY prod //p' "$SETUP")"; echo "r7v-offhost $(sed -n 's/^R7V HOSTKEY offhost //p' "$SETUP")"; } > "$KD/known_hosts"
PX="C:/PROGRA~1/Git/usr/bin/bash.exe $(cygpath -m "$KD/px.sh")"   # 8.3 path: the ProxyCommand is parsed by Windows OpenSSH (a space in "Program Files" would split it)
cat > "$KD/cfg" <<EOF
# REHEARSAL transport (r7v-run.sh): the containers have no network; ProxyCommand reaches each one's sshd through docker exec.
Host r7v-prod r7v-prod-arm
  HostName r7v-prod
  HostKeyAlias r7v-prod
  ProxyCommand $PX $CA nc 127.0.0.1 22
Host r7v-offhost
  HostName r7v-offhost
  HostKeyAlias r7v-offhost
  ProxyCommand $PX $CB nc 127.0.0.1 22
Host r7v-prod r7v-offhost
  User afldb-verify
Host r7v-prod-arm
  User arm
Host *
  UserKnownHostsFile $KDM/known_hosts
  GlobalKnownHostsFile $KDM/known_hosts
EOF
CFG=$KDM/cfg; KV=$KDM/verify; KO=$KDM/other; KA=$KDM/arm
# ---- r9: FIXTURE qualifications of the off-host container (simulated independence; the wrapper takes them with --rehearsal only)
OFFOFF=$(sed -n 's/^R7V OFFHOST-UTC-OFFSET //p' "$SETUP")
OFP=$("$WKEYGEN" -lf "$KDM/known_hosts" | tr -d '\r' | awk '$3 == "r7v-offhost" {print $2}')
mkdir -p "$KD/qual/records"
printf '%s\n' "FIXTURE qualification record (r7v-run.sh $RID, $(date -u +%FT%TZ)): r7v-offhost is a disposable container on streamanator," \
  "inside streamanator arm's control. Its independence is SIMULATED for the rehearsal; this record establishes nothing about any machine." > "$KD/qual/records/r7v-fixture.txt"
RSF=$(sha256sum < "$KD/qual/records/r7v-fixture.txt" | cut -c1-64)
mkq() { printf '%s\n' "# FIXTURE qualification (r7v-run.sh $RID): rehearsal transport only" "format=afldb-offhost-qualification-fixture-v1" \
  "host=$2" "address=r7v-offhost" "hostkey=$3" "record-file=records/r7v-fixture.txt" "record-sha256=$RSF" "qualified-on=$DAY" \
  "rehearsal-utc-offset=$OFFOFF" > "$KD/qual/$1"; }
mkq Q-ok r7v-offhost "$OFP"; mkq Q-streamanator streamanator "$OFP"; mkq Q-wrongkey r7v-offhost "SHA256:$(printf 'A%.0s' {1..43})"
QF=(--qualification-fixture "$KDM/qual/Q-ok")
{ echo "[HARNESS] r9 FIXTURE qualification Q-ok (sha256 $(sha256sum < "$KD/qual/Q-ok" | cut -c1-64)), record sha256 $RSF:"; sed 's/^/   /' "$KD/qual/Q-ok"
  echo "[HARNESS] r9 also: Q-streamanator (host=streamanator), Q-wrongkey (a host key not in the rehearsal known_hosts)"; } >> "$HDR"
[[ $OFP =~ ^SHA256:[A-Za-z0-9+/]{43}$ && $OFFOFF =~ ^-?[0-9]+$ ]] || { say "STOP cannot build the fixture qualification (fingerprint '$OFP', offset '$OFFOFF')"; say "R7 VERIFY HARNESS RESULT FAIL"; exit 1; }
say "== r7v $RID day $DAY containers $CA $CB; transport ProxyCommand docker exec; client $WSSH ($("$WSSH" -V 2>&1 | tr -d '\r'))"
norm() { sed -E 's/ (nonce|at|g0a-nonce|g0a-at|g0b-nonce|g0b-at)=[^ ]+//g'; }
wcall() { # log args... : runs the documented wrapper (rehearsal transport) and logs it; sets WRC and WOUT
  local log=$1; shift
  WOUT=$(bash "$CALL" --rehearsal "$CFG" --key "$KV" "$@" 2>&1); WRC=$?
  { echo "\$ bash afldb-verify-call.sh --rehearsal <cfg> --key <fresh verify key> $*"; printf '%s\n' "$WOUT"; echo "[HARNESS] wrapper exit $WRC"; } >> "$log"
}
vline() { grep '^OWNER VERDICT' <<< "$1" | tail -1; }
hdr() { { cat "$HDR"; echo; echo "== scenario $1 ($(date -u +%FT%TZ))"; } > "$2"; }

# ---- a: G0 success
LA=$LOGS/$RID-a-g0-success.log; hdr a "$LA"
wcall "$LA" "${QF[@]}" g0 "$DAY"; A_OUT=$WOUT; A_RC=$WRC; A_V=$(vline "$WOUT")
A_LAB=$(grep -c '\[ARM-PRODUCED' <<< "$WOUT")
{ echo "[HARNESS] r8: SCOPE line: $(grep '^G0 SCOPE: ' <<< "$WOUT" | cut -c1-120)..."; echo "[HARNESS] r8: lines labelled ARM-PRODUCED ($A_LAB):"; grep '\[ARM-PRODUCED' <<< "$WOUT" | cut -c1-200 | sed 's/^/   /'
  echo "[HARNESS] r9: the G0B RESULT line's scheduled-transfer evidence: $(grep '^AFLDB-VERIFY RESULT G0B' <<< "$WOUT" | grep -o ' dispatch-at=.*')"; } >> "$LA"
A_EV=0; [[ $A_V == *" dispatch-at=20"*"Z received-at=20"*"Z complete-at=20"*"Z received-sha256="[0-9a-f]*" rehash-sha256="[0-9a-f]*" qualification=FIXTURE qual-sha256="* ]] && A_EV=1
if [ "$A_RC" = 0 ] && [[ $A_V == "OWNER VERDICT G0 PASS transport=rehearsal"* ]] && grep -q '^-- G0b: qualified' <<< "$WOUT" && grep -q '^AFLDB-VERIFY RESULT G0B PASS' <<< "$WOUT" \
   && grep -q '^G0 SCOPE: .*qualification=FIXTURE: the endpoint.s independence is SIMULATED' <<< "$WOUT" && [ "$A_EV" = 1 ] \
   && grep -q '^PASS scheduled pull .*\[ARM-PRODUCED' <<< "$WOUT" && grep -q '^INVOCATION linked .*\[ARM-PRODUCED' <<< "$WOUT"; then
  res a "PASS g0-success (FIXTURE qualification): exit 0, G0 SCOPE line (FIXTURE), five evidence fields, $A_LAB ARM-PRODUCED label(s); $(grep -o 'dispatch-at=[^ ]* received-at=[^ ]* complete-at=[^ ]*' <<< "$A_V") qualification=FIXTURE"
else res a "FAIL g0-success: exit $A_RC; $(cut -c1-300 <<< "$A_V")"; fi
say "G0 PROD RESULT and verdict lines in the wrapper output of scenario a:"; grep -E '^G0 PROD RESULT|^OWNER VERDICT G0|^-- G0b' <<< "$A_OUT" | cut -c1-260 | sed 's/^/   /' | while IFS= read -r l; do say "$l"; done
grep -q '^G0 PROD RESULT PASS' <<< "$A_OUT" && GP=1 || GP=0
say "logs: $(cd "$LOGS" && ls "$RID"-*.log | tr '\n' ' ')"
[ "$BAD" = 0 ] && [ "$GP" = 1 ] && say "R7V G0DATE RESULT PASS (fixture day $GATE_DAY: scenario a PASS and 'G0 PROD RESULT PASS' seen in the production core's output)" || say "R7V G0DATE RESULT FAIL ($BAD scenario(s); G0 PROD RESULT PASS seen: $GP)"
[ "$BAD" = 0 ] && [ "$GP" = 1 ]
