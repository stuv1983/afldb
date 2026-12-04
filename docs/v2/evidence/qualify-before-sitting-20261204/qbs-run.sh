#!/usr/bin/env bash
# qbs-run.sh (qualify-before-sitting, 4 Dec 2026): the REAL callers of candidate qualification on DEV, on a NON-sitting date.
# REHEARSAL ONLY: disposable streamanator containers, never production; streamanator is never an endpoint (the off-host container is a
# FIXTURE named r7v-offhost). A reduced copy of release-18a018d6-successor-20261201/rehearsal/g0date/r7v-run-g0date.sh (itself a reduced
# r7v-run.sh): every byte sent comes from git objects of <REV>, this running file must equal REV's copy, DEV connections are at least 9 s
# apart, and the unchanged r7v-host-g0date.sh starts the containers with R7V_GATE_DAY = today (Melbourne). In the containers the REAL
# afldb-backup.timer seals a dump on production, and the REAL `10 3 * * *` cron job of arm runs the REAL offhost-pull.sh on the
# off-host container; the bundle installed in both is REV's; the workstation runs REV's afldb-verify-call.sh over the rehearsal
# transport. Scenarios (want exit):
#   c1 candidate-version                                   3  CANDIDATE EVIDENCE VERSION COMPLETE, no OWNER VERDICT
#   c2 candidate-g0 <today, not a sitting date>            3  G0 PROD RESULT PASS, G0B five evidence fields, CANDIDATE EVIDENCE G0 COMPLETE
#   c3 candidate-g0 <yesterday>                            1  the production core STOPs (today is not that date): INCOMPLETE
#   c4 candidate-g0 <today> --host streamanator            1  refused before any call
#   r1 release g0 <today>                                  2  usage: the release rule stays dated
#   r2 release g0 2026-12-02 (the dated sitting)           1  passes the wrapper's rule, the production core STOPs (today is not 2 Dec)
#   r3 FIXTURE re-dated wrapper: release g0 <today>        0  OWNER VERDICT G0 PASS (FIXTURE) with the SAME installed bundle (BUNDLE_SHA
#                                                             unchanged by the re-dating): a re-dating needs no reinstall
# Usage: R7V_IMAGE=<local r7v-sysd-* image on DEV> [G0DATE_LOGS=<abs dir>] bash qbs-run.sh <REV> <RID>
# Last line: "QBS DEV RESULT PASS|FAIL ...". Exit 0 only on PASS.
set -uo pipefail; export LC_ALL=C
[ $# = 2 ] && [ -n "$1" ] && [[ $2 =~ ^[a-z0-9]{2,16}$ ]] || { echo "usage: bash qbs-run.sh <REV> <RID: lowercase a-z0-9, 2-16 characters>"; exit 2; }
REV=$1; RID=$2; KEEPIMG=; [ -z "${R7V_IMAGE:-}" ] || KEEPIMG=--keep-image   # a borrowed image is never removed
SELFD=$(cd "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P) || exit 2; SELF=$SELFD/$(basename -- "${BASH_SOURCE[0]}")
TOP=$(git -C "$SELFD" rev-parse --show-toplevel) || { echo "STOP not inside a git worktree"; exit 2; }
REL=$(git -C "$SELFD" rev-parse --show-prefix)$(basename -- "$SELF")
COMMIT=$(git -C "$TOP" rev-parse --verify --quiet "$REV^{commit}") || { echo "STOP unknown revision $REV"; exit 2; }
HG=docs/v2/evidence/release-18a018d6-successor-20261201/rehearsal/g0date/r7v-host-g0date.sh   # the parameterised host script (unchanged, taken from REV)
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
# qbs: the point of the run. The G0 core must accept today (a NON-sitting date) and the release rule of the wrapper must NOT.
[ -n "$G0RE" ] && [ -n "$WRE" ] && [[ $GATE_DAY =~ $G0RE ]] && ! [[ $GATE_DAY =~ $WRE ]] || { echo "STOP REV's G0 core ($G0RE) must accept today's Melbourne date $GATE_DAY and the wrapper's release rule ($WRE) must not: this run proves qualification on a non-sitting date"; rm -rf "$W0"; exit 2; }
YDAY=$(date -u -d "$GATE_DAY - 1 day" +%F)
BDIG=$(sha256sum < "$WT/$R7/verify/bundle/SHA256SUMS" | cut -c1-64)
{ echo "== qbs-run $RID $(date -u +%FT%TZ) workstation $(hostname) user $(id -un); REV $COMMIT; FIXTURE day (today, Melbourne) $GATE_DAY"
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
WS=$(dev 'mktemp -d -p /mnt/ssd qbs-r7v-'"$RID"'.XXXXXX') || exit 1
echo "workspace $WS" | tee -a "$HDR"
mkdir -p "$KD/stage2/$R7/verify-harness" && git -C "$TOP" show "$COMMIT:$HG" > "$KD/stage2/$R7/verify-harness/r7v-host.sh" || { echo "STOP r7v-host-g0date.sh is not in $COMMIT"; exit 2; }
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

# ---- qbs scenarios
lastv() { grep -E '^(OWNER VERDICT|CANDIDATE EVIDENCE)' <<< "$1" | tail -1 | cut -c1-300; }
nov() { ! grep -q '^OWNER VERDICT' <<< "$1"; }
CAND=(--host r7v-offhost --address r7v-offhost --hostkey "$OFP")
LC=$LOGS/$RID-candidate.log; hdr candidate "$LC"
# c1
wcall "$LC" candidate-version "${CAND[@]}" --utc-offset "$OFFOFF"   # a rehearsal candidate takes the fixture offset (cand_load), as r12q T61
if [ "$WRC" = 3 ] && nov "$WOUT" && grep -q '^CANDIDATE EVIDENCE VERSION COMPLETE transport=rehearsal .*host=r7v-offhost role=offhost .*qualification=candidate qual-sha256=none' <<< "$WOUT"; then
  res c1 "PASS candidate-version: exit 3, $(lastv "$WOUT" | cut -c1-120)"; else res c1 "FAIL candidate-version: exit $WRC; $(lastv "$WOUT")"; fi
# c2: the point of the run
wcall "$LC" candidate-g0 "$DAY" "${CAND[@]}" --utc-offset "$OFFOFF"; C2=$WOUT; C2V=$(grep -E "^CANDIDATE EVIDENCE" <<< "$WOUT" | tail -1)   # the whole line (lastv cuts at 300)
if [ "$WRC" = 3 ] && nov "$WOUT" && grep -q '^G0 PROD RESULT PASS' <<< "$WOUT" && grep -q '^AFLDB-VERIFY RESULT G0B PASS' <<< "$WOUT" \
   && grep -q '^PASS scheduled pull .*\[ARM-PRODUCED' <<< "$WOUT" && grep -q '^CANDIDATE SCOPE: the unpinned candidate r7v-offhost' <<< "$WOUT" \
   && [[ $C2V == "CANDIDATE EVIDENCE G0 COMPLETE transport=rehearsal "*" date=$DAY "*" dispatch-at=20"*"Z received-at=20"*"Z complete-at=20"*"Z received-sha256="[0-9a-f]*" rehash-sha256="[0-9a-f]*" qualification=candidate qual-sha256=none candidate-hostkey=$OFP"* ]]; then
  res c2 "PASS candidate-g0 $DAY (not a sitting date): exit 3; $(grep -o 'dispatch-at=[^ ]* received-at=[^ ]* complete-at=[^ ]*' <<< "$C2V")"
else res c2 "FAIL candidate-g0 $DAY: exit $WRC; $C2V"; fi
# c3
wcall "$LC" candidate-g0 "$YDAY" "${CAND[@]}" --utc-offset "$OFFOFF"
if [ "$WRC" = 1 ] && nov "$WOUT" && grep -q "^STOP today (Melbourne) is $DAY, not $YDAY" <<< "$WOUT" && grep -q "^CANDIDATE EVIDENCE G0 INCOMPLETE .*date=$YDAY step=G0a" <<< "$WOUT"; then
  res c3 "PASS candidate-g0 $YDAY: exit 1, the production core refuses a date that is not today"; else res c3 "FAIL candidate-g0 $YDAY: exit $WRC; $(lastv "$WOUT")"; fi
# c4
wcall "$LC" candidate-g0 "$DAY" --host streamanator --address r7v-offhost --hostkey "$OFP" --utc-offset "$OFFOFF"
if [ "$WRC" = 1 ] && nov "$WOUT" && ! grep -q '^-- G0a' <<< "$WOUT" && grep -q '^CANDIDATE EVIDENCE G0 INCOMPLETE .*step=qualification .*root-equivalent' <<< "$WOUT"; then
  res c4 "PASS candidate named streamanator: exit 1, refused before any call"; else res c4 "FAIL streamanator candidate: exit $WRC; $(lastv "$WOUT")"; fi
LR=$LOGS/$RID-release.log; hdr release "$LR"
# r1
wcall "$LR" "${QF[@]}" g0 "$DAY"
if [ "$WRC" = 2 ] && nov "$WOUT" && ! grep -q '^-- G0a' <<< "$WOUT" && grep -q '^usage: afldb-verify-call.sh ' <<< "$WOUT"; then
  res r1 "PASS release g0 $DAY: exit 2 usage, no call (the release rule stays dated: $WRE)"; else res r1 "FAIL release g0 $DAY: exit $WRC; $(lastv "$WOUT")"; fi
# r2
wcall "$LR" "${QF[@]}" g0 2026-12-02
if [ "$WRC" = 1 ] && grep -q "^STOP today (Melbourne) is $DAY, not 2026-12-02" <<< "$WOUT" && grep -q '^OWNER VERDICT G0 STOP transport=rehearsal .*date=2026-12-02 step=G0a' <<< "$WOUT"; then
  res r2 "PASS release g0 2026-12-02: exit 1, G0a STOP (the core's today check)"; else res r2 "FAIL release g0 2026-12-02: exit $WRC; $(lastv "$WOUT")"; fi
# r3: a FIXTURE re-dating of the wrapper only (its release rule also accepts today), packet digests regenerated by build-sums.sh
WF=$W0/wf; mkdir -p "$WF/$R7" && cp -r "$WT/$R7/verify" "$WF/$R7/verify" || { say "STOP copy for r3"; exit 1; }
sed -i "s/^\( *\[ \$# = 1 \] && \[\[ \$1 =~ \^(\)\(2026-12-02|2026-12-03\)\()\$ \]\] || usage; D=\$1\)$/\1\2|$DAY\3/" "$WF/$R7/verify/afldb-verify-call.sh"
(cd "$WF/$R7/verify" && bash build-sums.sh > /dev/null && bash build-sums.sh --check > /dev/null) || { say "STOP r3 build-sums"; exit 1; }
FWRE=$(sed -n 's/^ *\[ \$# = 1 \] && \[\[ \$1 =~ \(\^[^ ]*\$\) \]\] || usage; D=\$1$/\1/p' "$WF/$R7/verify/afldb-verify-call.sh" | head -n 1)
FB=$(sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p' "$WF/$R7/verify/afldb-verify-call.sh"); RB=$(sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p' "$CALL")
FP=$(sha256sum < "$WF/$R7/verify/SHA256SUMS" | cut -c1-64); RP=$(sha256sum < "$WT/$R7/verify/SHA256SUMS" | cut -c1-64)
CHG=$(cd "$W0" && diff -rq "wt/$R7/verify" "wf/$R7/verify" | sed "s#wt/$R7/##;s#wf/$R7/##" | tr '\n' ';')
{ echo "[HARNESS] r3 FIXTURE re-dating (not a reviewed re-dating): release rule $FWRE; files changed: $CHG"
  echo "[HARNESS] r3 BUNDLE_SHA REV $RB fixture $FB ($([ "$FB" = "$RB" ] && echo SAME: the installed bundle is unchanged || echo DIFFERS)); packet P_VERIFY REV $RP fixture $FP"; } | tee -a "$LR" >> "$HDR"
WOUT=$(bash "$WF/$R7/verify/afldb-verify-call.sh" --rehearsal "$CFG" --key "$KV" "${QF[@]}" g0 "$DAY" 2>&1); WRC=$?
{ echo "\$ bash <FIXTURE re-dated copy>/afldb-verify-call.sh --rehearsal <cfg> --key <fresh verify key> ${QF[*]} g0 $DAY"; printf '%s\n' "$WOUT"; echo "[HARNESS] wrapper exit $WRC"; } >> "$LR"
R3V=$(grep -E "^OWNER VERDICT" <<< "$WOUT" | tail -1)   # the whole line (lastv cuts at 300)
if [ "$WRC" = 0 ] && [ "$FB" = "$RB" ] && [ "$FP" != "$RP" ] && [ "$CHG" = "Files verify/SHA256SUMS and verify/SHA256SUMS differ;Files verify/afldb-verify-call.sh and verify/afldb-verify-call.sh differ;" ] \
   && [[ $R3V == "OWNER VERDICT G0 PASS transport=rehearsal "*" date=$DAY "*" qualification=FIXTURE qual-sha256="* ]] && grep -q '^G0 PROD RESULT PASS' <<< "$WOUT"; then
  res r3 "PASS FIXTURE re-dated wrapper g0 $DAY: exit 0 with the unchanged installed bundle $RB (only the wrapper and its packet SHA256SUMS changed)"
else res r3 "FAIL FIXTURE re-dated wrapper: exit $WRC; bundle $FB vs $RB; changed: $CHG; $R3V"; fi
say "G0 PROD RESULT lines: c2 $(grep -c '^G0 PROD RESULT PASS' <<< "$C2") r3 $(grep -c '^G0 PROD RESULT PASS' <<< "$WOUT")"
say "logs: $(cd "$LOGS" && ls "$RID"-*.log | tr '\n' ' ')"
[ "$BAD" = 0 ] && say "QBS DEV RESULT PASS (non-sitting day $DAY: c1 c2 c3 c4 r1 r2 r3 PASS; REV $COMMIT)" || say "QBS DEV RESULT FAIL ($BAD scenario(s); REV $COMMIT)"
[ "$BAD" = 0 ]
