#!/usr/bin/env bash
# r8p-run.sh (R6 r8, 28 Nov 2026): REHEARSAL of OWNER-PROCEDURE.md from the WORKSTATION (Git Bash). REHEARSAL ONLY: one disposable
# streamanator container, never production (209.38.87.252 / alias afldb is never contacted). Production today's shape is the FIXTURE:
# arm with sudo. `docker exec` as root stands in for the provider console [HARNESS]. The admin account gets its own fresh test key;
# the workstation's real Windows OpenSSH reaches the container's real sshd through a ProxyCommand transport
# (ssh arm@streamanator docker exec -i <ctr> nc 127.0.0.1 22; the container stays --network none) [HARNESS transport].
# Every byte installed reaches the container ONLY through the admin SSH path, as one tar the workstation built and hashed; the
# admin root session re-verifies it against the workstation's digests, passed as arguments.
# Usage: bash r8p-run.sh [--verify-rev <rev>] <RID>
#   --verify-rev REV  the stage tar is `git archive REV` of the bundle paths (plus the workstation's verify public key), and every
#                     harness file sent equals its blob at REV; otherwise the worktree bytes are used (development evidence only).
#   --bundles-rev REV (development only, without --verify-rev) the R7 backup/verify bundles and tools/maintenance/backup.sh come
#                     from `git archive REV` and the owner checks from the worktree; for a run while another agent edits R7.
# r9: the stage tar also carries $R9/phase4 (afldb-phase4.sh + SHA256SUMS), staged and pin-checked in the admin root session (2.1.8);
# Phase 4 runs through it (4.0 entry, 4.1 gpasswd -d arm sudo, 4.2 verify); 4.4 and 4.5 are tee'd in the admin root session and
# copied back over the admin path, as are the Phase 3 outputs 3.5/3.6/3.11/3.12; 4.6 is the wrapper `version` after them; real
# wrapper a2 (and, after 4.6, g0) calls give the gate verdicts; the workstation acceptance checker $R9/accept/afldb-gate-accept.sh
# (from the same bytes: --verify-rev blob, else worktree, checked against its SHA256SUMS line) judges them in --rehearsal mode; the
# Phase 4 back-out runs last at the console stand-in. Every saved owner input is $LOGS/<RID>-in-<step>.log.
# Scenarios print `SCENARIO <name> PASS|FAIL|PENDING expect=... got=...`; the run ends `R8 PROCEDURE HARNESS RESULT PASS|FAIL`.
# A PENDING scenario (an interface agent B owns that is not in the bytes under test) makes the result FAIL, never PASS.
# r10 (Astra cases 3 and 4): Phase 4 is $R10/phase4/afldb-phase4.sh: 4.0 entry makes its own state directory and prints the apply,
# verify and back-out commands with state and seal; 4.1 and 4.2 run them as printed; the console back-out runs the command 4.1
# printed, in a fresh session. 4.4 and 4.5 carry ACCESS-EPOCH. access-change: after the saved 4.4-4.6 PASS, the back-out (a same-boot
# access change) prints VOID; a new 4.6 and gate verdict with the saved 4.4/4.5 is NO-GO failed=access; fresh 4.4r is BLOCKED and
# NO-GO failed=owner-checks.
# r11 (access lock and hold in afldb-phase4.sh): hold-blocks-backout, immediately before the console back-out: the adm-hold block
# (OWNER-PROCEDURE section A) runs at the console stand-in with E = AE1 (the epoch 4.1 recorded, equal to the saved 4.4 ACCESS-EPOCH
# line) and B = the saved 4.4 BOOT-ID line (no GO line exists in a rehearsal: A2/G0 STOP in a container; these are the values the
# GO line's access-epoch= and boot= would carry), in the background with its stdin a FIFO; while it is ACTIVE, hold-status --hold-id
# exits 0 and the back-out 4.1 printed, run as printed, is REFUSED (exit 1) with the epoch file byte-identical and nothing changed;
# `release` then gives RELEASED refused-changes=1. The back-out after it runs unchanged. hold-void-after-change, after the back-out:
# the adm-hold block with AE1 is REFUSED: VOID (exit 1); with AE2 it is ACTIVE, then RELEASED (exit 0) by `release`. The checker's
# rehearsal line `INFO authority: not checked` is not a failed part. WT is now the worktree holding this script (was fixed to the
# coordinator's checkout), so a run from another worktree reads and logs only there.
# r12 (29 Nov 2026; F1, Astra OPEN 2; OPEN pending Astra's re-review): the r12 wrapper verifies its own packet (SHA256SUMS beside it)
# and the r12 checker's part (j) reads the reviewed packet digest from HEAD:$R7/verify/SHA256SUMS of its own clone. The workstation
# side is therefore a stand-in OWNER CLONE, $KD/ws: a git repository holding the WHOLE $R7/verify packet from the stage tar (the bytes
# under test, as before) and the checker pair, committed; the wrapper and the checker run from it, and ACC passes --wrapper-packet
# <VSUMS> (the P_VERIFY the workstation computed), as the r12 ws-accept does. Nothing else changes.
set -uo pipefail; export LC_ALL=C
VREV=; BREV=
while :; do case ${1:-} in --verify-rev) VREV=${2:?rev}; shift 2;; --bundles-rev) BREV=${2:?rev}; shift 2;; *) break;; esac; done
RID=${1:?rid}; [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
WT=$(git -C "$(dirname -- "$0")" rev-parse --show-toplevel) || { echo "STOP the harness is not inside a git worktree"; exit 2; }
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
R8=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128
R9=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128
R10=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128
HD=$WT/$R8/procedure-harness; LOGS=$HD/logs; mkdir -p "$LOGS"
DEVSSH=(ssh -o BatchMode=yes -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100)
WSSH=C:/Windows/System32/OpenSSH/ssh.exe; WKEYGEN=C:/Windows/System32/OpenSSH/ssh-keygen.exe
LOG=$LOGS/$RID-run.log; SUM=$LOGS/$RID-summary.log; : > "$LOG"; : > "$SUM"
say() { printf '%s\n' "$*" | tee -a "$SUM" >> "$LOG"; printf '%s\n' "$*"; }
log() { printf '%s\n' "$*" >> "$LOG"; }
BAD=0; PEND=0
res() { local n=$1 s=$2; shift 2; say "SCENARIO $n $s $*"; case $s in PASS) ;; PENDING) PEND=$((PEND + 1));; *) BAD=$((BAD + 1));; esac; }
pace() { sleep 4; }   # the owner's home firewall IPS blocks bursts of SSH connections: keep them few and spaced

# ------------------------------------------------------------------------------------------ inputs and their verification
STAGE_PATHS=("$R7/backup" "$R7/verify" "$R8/owner-checks" "$R10/phase4/afldb-phase4.sh" "$R10/phase4/SHA256SUMS" tools/maintenance/backup.sh)
SENT=("$R8/procedure-harness/r8p-host.sh" "$R8/procedure-harness/r8p-container.sh" "$R8/procedure-harness/r8p-admin.sh"
      deploy/afldb-backup.service deploy/afldb-backup.timer deploy/afldb-backup-failed.service)
WSIDE=("$R9/accept/afldb-gate-accept.sh" "$R9/accept/SHA256SUMS")   # run on the workstation only, from the same revision's bytes
KD=$(mktemp -d); KDM=$(cygpath -m "$KD"); chmod 700 "$KD"
WS=
cleanup() {
  if [ -n "$WS" ]; then log "== cleanup"; "${DEVSSH[@]}" "bash '$WS/fix/r8p-host.sh' '$WS' '$RID' down" 2>&1 | tee -a "$LOG" | tee -a "$SUM"; fi
  rm -rf "$KD"
}
trap cleanup EXIT
{ echo "== r8p-run $RID $(date -u +%FT%TZ) workstation $(hostname) id=[$(id)]; worktree HEAD $(git -C "$WT" rev-parse HEAD)"
  echo "[HARNESS] client $WSSH ($("$WSSH" -V 2>&1 | tr -d '\r'))"; } | tee -a "$LOG"
for f in "${SENT[@]}" "${WSIDE[@]}" "$R8/owner-checks/afldb-owner-checks.sh" "$R10/phase4/afldb-phase4.sh"; do grep -q $'\r' "$WT/$f" && { echo "STOP $f contains CR bytes"; exit 2; }; done
mkdir -p "$KD/accept"
if [ -n "$VREV" ]; then
  REV=$(git -C "$WT" rev-parse --verify "$VREV^{commit}") || { echo "STOP unknown revision $VREV"; exit 2; }
  bad=0; log "[TRANSPORT] pre-send verification against $REV:"
  for f in "${SENT[@]}"; do w=$(sha256sum < "$WT/$f" | cut -c1-64); g=$(git -C "$WT" show "$REV:$f" 2>/dev/null | sha256sum | cut -c1-64)
    [ "$w" = "$g" ] && log "   EQUAL $w  $f" || { log "   DIFFERS worktree $w blob $g  $f"; bad=1; }; done
  [ $bad = 0 ] || { echo "STOP the harness files differ from $REV"; exit 2; }
  for f in "${WSIDE[@]}"; do git -C "$WT" show "$REV:$f" > "$KD/accept/${f##*/}" || { echo "STOP $f is not in $REV"; exit 2; }; log "   BLOB $(sha256sum < "$KD/accept/${f##*/}" | cut -c1-64)  $f (workstation side)"; done
  git -C "$WT" archive --format=tar --output="$KDM/stage.tar" "$REV" "${STAGE_PATHS[@]}" || { echo "STOP git archive"; exit 2; }
  log "[TRANSPORT] stage tar = git archive $REV ${STAGE_PATHS[*]} (+ keys/afldb_verify.pub below)"
  BYTES="git archive $REV"
else
  for f in "${SENT[@]}"; do log "   WORKTREE $(sha256sum < "$WT/$f" | cut -c1-64)  $f"; done
  for f in "${WSIDE[@]}"; do cp "$WT/$f" "$KD/accept/"; log "   WORKTREE $(sha256sum < "$WT/$f" | cut -c1-64)  $f (workstation side)"; done
  if [ -n "$BREV" ]; then
    BR=$(git -C "$WT" rev-parse --verify "$BREV^{commit}") || { echo "STOP unknown revision $BREV"; exit 2; }
    git -C "$WT" archive --format=tar --output="$KDM/stage.tar" "$BR" "$R7/backup" "$R7/verify" tools/maintenance/backup.sh || { echo "STOP git archive"; exit 2; }
    tar -C "$WT" -rf "$KD/stage.tar" "$R8/owner-checks" "$R10/phase4/afldb-phase4.sh" "$R10/phase4/SHA256SUMS" || { echo "STOP tar"; exit 2; }
    log "[TRANSPORT] --bundles-rev: the R7 bundles and backup.sh are git archive $BR; the owner checks are WORKTREE bytes (development evidence, not a committed revision)"
    BYTES="bundles $BR + worktree owner checks"
  else
    tar -C "$WT" -cf "$KD/stage.tar" "${STAGE_PATHS[@]}" || { echo "STOP tar"; exit 2; }
    log "[TRANSPORT] no --verify-rev: the stage tar holds WORKTREE bytes of ${STAGE_PATHS[*]} (development evidence, not a committed revision)"
    BYTES="worktree"
  fi
fi
# the bundle digests as the WORKSTATION computes them from the bytes it sends (the procedure's <R8-PIN:...> values)
BSUMS=$(tar -xOf "$KD/stage.tar" "$R7/backup/SHA256SUMS" | sha256sum | cut -c1-64)
VSUMS=$(tar -xOf "$KD/stage.tar" "$R7/verify/SHA256SUMS" | sha256sum | cut -c1-64)
CSUMS=$(tar -xOf "$KD/stage.tar" "$R8/owner-checks/SHA256SUMS" | sha256sum | cut -c1-64)
P4SUMS=$(tar -xOf "$KD/stage.tar" "$R10/phase4/SHA256SUMS" | sha256sum | cut -c1-64)
# the acceptance checker: its SHA256SUMS line must hold for the bytes the workstation will run
ACCSUMS=$(sha256sum < "$KD/accept/SHA256SUMS" | cut -c1-64)
(cd "$KD/accept" && grep ' afldb-gate-accept.sh$' SHA256SUMS | sha256sum -c --strict --quiet) || { echo "STOP the acceptance checker does not match its SHA256SUMS line"; exit 2; }
GUARD_B=0; GUARD_V=0; ASARM=0
tar -xOf "$KD/stage.tar" "$R7/backup/install-backup.sh" | grep -q 'REFUSED: root session descends from arm' && GUARD_B=1
tar -xOf "$KD/stage.tar" "$R7/verify/install-verify.sh" | grep -q 'REFUSED: root session descends from arm' && GUARD_V=1
tar -xOf "$KD/stage.tar" "$R7/backup/verify-backup-install.sh" | grep -q -- '--as-arm' && ASARM=1
log "[HARNESS] in the bytes under test: install-backup.sh guard=$GUARD_B install-verify.sh guard=$GUARD_V verify-backup-install.sh --as-arm=$ASARM"

# fresh test keys (Windows ssh-keygen: owner-only ACLs, as the Windows client requires) and passwords (never printed)
for k in admin arm verify swap; do "$WKEYGEN" -q -t ed25519 -N '' -C "r8p-$RID-$k" -f "$KDM/$k" > /dev/null || { echo "STOP ssh-keygen"; exit 2; }; tr -d '\r' < "$KD/$k.pub" > "$KD/$k.pub.lf"; done
fpw() { "$WKEYGEN" -lf "$KDM/$1.pub" | tr -d '\r' | awk '{print $2}'; }
AFP=$(fpw admin); VFP=$(fpw verify)
(umask 077; od -An -N12 -tx1 /dev/urandom | tr -d ' \n' > "$KD/apw"; echo >> "$KD/apw"; od -An -N12 -tx1 /dev/urandom | tr -d ' \n' > "$KD/armpw"; echo >> "$KD/armpw")
mkdir -p "$KD/stagekeys/keys"; cp "$KD/verify.pub.lf" "$KD/stagekeys/keys/afldb_verify.pub"
tar -C "$KD/stagekeys" -rf "$KD/stage.tar" keys/afldb_verify.pub || { echo "STOP append key"; exit 2; }
TAR_SHA=$(sha256sum < "$KD/stage.tar" | cut -c1-64)
# the workstation wrapper is the one in the bytes under test (the same tar), never a separately edited worktree copy
# r12: the stand-in owner clone $KD/ws (see the header): the whole packet from the same tar, the checker pair, one commit
mkdir -p "$KD/ws/$R9/accept"; tar -C "$KD/ws" -xf "$KD/stage.tar" "$R7/verify" || { echo "STOP wrapper packet"; exit 2; }
cp "$KD/accept/afldb-gate-accept.sh" "$KD/accept/SHA256SUMS" "$KD/ws/$R9/accept/" || { echo "STOP checker copy"; exit 2; }
(cd "$KD/ws/$R7/verify" && sha256sum -c --strict --quiet SHA256SUMS) || { echo "STOP the wrapper packet in the stage tar does not verify"; exit 2; }
git -C "$KD/ws" init -q && git -C "$KD/ws" -c core.autocrlf=false add -A \
  && git -C "$KD/ws" -c user.name=r8p-owner-clone -c user.email=r8p@invalid -c commit.gpgsign=false commit -q -m 'r8p stand-in owner clone' \
  || { echo "STOP owner clone commit"; exit 2; }
[ "$(git -C "$KD/ws" cat-file blob "HEAD:$R7/verify/SHA256SUMS" | sha256sum | cut -c1-64)" = "$VSUMS" ] || { echo "STOP owner clone packet digest"; exit 2; }
log "[HARNESS] r12: stand-in owner clone <KD>/ws at $(git -C "$KD/ws" rev-parse HEAD): the whole \$R7/verify packet (digest $VSUMS) and the checker pair"
mkdir -p "$KD/fix/keys" "$KD/fix/deploy"
cp "$WT/$R8/procedure-harness/r8p-host.sh" "$WT/$R8/procedure-harness/r8p-container.sh" "$KD/fix/"
for u in afldb-backup.service afldb-backup.timer afldb-backup-failed.service; do cp "$WT/deploy/$u" "$KD/fix/deploy/"; done
cp "$KD/arm.pub.lf" "$KD/fix/keys/arm.pub"; cp "$KD/swap.pub.lf" "$KD/fix/keys/swap.pub"
{ echo "[HARNESS] workstation values: stage tar ($BYTES) $TAR_SHA; backup SHA256SUMS $BSUMS; verify SHA256SUMS $VSUMS; owner-checks SHA256SUMS $CSUMS; phase4 SHA256SUMS $P4SUMS; accept SHA256SUMS $ACCSUMS (workstation side)"
  echo "[HARNESS] fresh test keys: admin $AFP, verify $VFP, arm $(fpw arm), swap (arm's substitute) $(fpw swap); admin and arm passwords random, never printed"; } | tee -a "$LOG"

# ------------------------------------------------------------------------------------------ streamanator workspace, container (console stand-in)
WS=$("${DEVSSH[@]}" 'mktemp -d -p "$HOME" r8p-ws.XXXXXX') || { echo "STOP workspace"; WS=; exit 1; }
log "workspace $WS"; pace
tar -C "$KD/fix" -cf - . | "${DEVSSH[@]}" "mkdir -m 700 '$WS/fix' && tar -C '$WS/fix' -xf - && find '$WS/fix' -type f | wc -l" >> "$LOG"; pace
HX() { "${DEVSSH[@]}" "bash '$WS/fix/r8p-host.sh' '$WS' '$RID' $*"; }
SETUP=$(HX up < "$KD/armpw" 2>&1); printf '%s\n' "$SETUP" >> "$LOG"
grep -q '^R8P SETUP DONE' <<< "$SETUP" || { tail -20 <<< "$SETUP"; say "STOP setup failed"; say "R8 PROCEDURE HARNESS RESULT FAIL"; exit 1; }
C=$(sed -n 's/^R8P CTR //p' <<< "$SETUP"); HK=$(sed -n 's/^R8P HOSTKEY //p' <<< "$SETUP")
res setup PASS "expect=arm-with-sudo got=$(grep -m1 'arm as on production today' <<< "$SETUP" | cut -c1-160)"
echo "r8p-host $HK" > "$KD/known_hosts"
PX="C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes -i $(cygpath -m "$HOME/.ssh/afldb_dev") arm@10.0.40.100 docker exec -i $C nc 127.0.0.1 22"
cat > "$KD/cfg" <<EOF
# REHEARSAL transport (r8p-run.sh): the container has no network; ProxyCommand reaches its sshd through docker exec. Production uses
# -F none with the same options and the pinned production host key instead.
Host r8p-admin r8p-arm r7v-prod
  HostName r8p-host
  HostKeyAlias r8p-host
  ProxyCommand $PX
Host r8p-admin
  User afldb-admin
Host r8p-arm
  User arm
Host r7v-prod
  User afldb-verify
Host r7v-offhost
  HostName 127.0.0.1
  Port 9
  User afldb-verify
Host *
  UserKnownHostsFile $KDM/known_hosts
  GlobalKnownHostsFile $KDM/known_hosts
  StrictHostKeyChecking yes
  IdentitiesOnly yes
  IdentityAgent none
  BatchMode yes
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  ConnectTimeout 30
EOF
S() { local key=$1 host=$2; shift 2; "$WSSH" -F "$KDM/cfg" -o "IdentityFile=$KDM/$key" -T "$host" "$@"; }
# admin root step: the password line, then r8p-admin.sh, into sudo -S in the admin session
AS() { { cat "$KD/apw"; cat "$HD/r8p-admin.sh"; } | S admin r8p-admin "sudo -S -p '' -k /usr/bin/bash --noprofile --norc -s -- $*" 2>&1 | tr -d '\r'; }
L() { local f=$LOGS/$RID-$1.log; shift; { echo "== $RID $(date -u +%FT%TZ) $*"; cat; } > "$f"; cat "$f" >> "$LOG"; }
IN() { printf '%s' "$LOGS/$RID-in-$1.log"; }   # a saved owner input (the file the owner keeps), byte for byte as received
# r9: copy the admin's handed-over files back over the admin path; each <name>.txt becomes $(IN <name>)
fetch() {
  local o; o=$(S admin r8p-admin 'cd ~/afldb-r9-evidence && for f in *.txt; do printf "=== R8P FILE %s\n" "$f"; cat -- "$f"; done' 2>&1 | tr -d '\r')
  awk -v p="$LOGS/$RID-in-" '/^=== R8P FILE [A-Za-z0-9._-]+\.txt$/ {if (f) close(f); f = p $4; sub(/\.txt$/, ".log", f); printf "" > f; next} f {print >> f}' <<< "$o"
  printf '%s\n' "$o" | grep '^=== R8P FILE' | L "fetch-$1" "workstation: saved outputs copied back over the admin path ($1)"
}
# r9: one rehearsal wrapper call; raw output to $(IN <name>), exit status in WRC
WCALL() {
  local n=$1; shift
  WO=$(bash "$KD/ws/$R7/verify/afldb-verify-call.sh" --rehearsal "$KDM/cfg" --key "$KDM/verify" "$@" 2>&1); WRC=$?
  WO=$(tr -d '\r' <<< "$WO"); printf '%s\n' "$WO" > "$(IN "$n")"
  printf '%s\nexit %s\n' "$WO" "$WRC" | L "wrapper-$n" "workstation: afldb-verify-call.sh $*"
}
# r9: the acceptance checker (bytes under test) in --rehearsal mode; AF = its last line, ARC = its exit, AFAIL = its failed= list
ACC() {
  local n=$1 g=$2
  AO=$(bash "$KD/ws/$R9/accept/afldb-gate-accept.sh" --gate "$g" --owner-checks "$3" --reverify "$4" --version "$5" --verdict "$6" --verdict-exit "$7" --confirm "$8" --rehearsal --wrapper-packet "$VSUMS" 2>&1); ARC=$?   # r12: the owner clone, --wrapper-packet
  printf '%s\nexit %s\n' "$AO" "$ARC" | L "accept-$n-$g" "workstation: afldb-gate-accept.sh --gate $g --rehearsal ($n): inputs ${3##*/} ${4##*/} ${5##*/} ${6##*/} exit $7 confirm ${8##*/}"
  AF=$(tail -n 1 <<< "$AO"); AFAIL=$(sed -n 's/.* NO-GO failed=\([^ ]*\) .*/\1/p' <<< "$AF")
}

# ------------------------------------------------------------------------------------------ Phase 0 and 1 at the console stand-in
pace
# step 1.3 as written (R8-F-13): the workstation strips CR (Windows ssh-keygen writes CRLF) before arm carries the key
O=$(tr -d '\r' < "$KD/admin.pub" | S arm r8p-arm 'umask 077; cat > ~/afldb_admin.pub; echo "carried by arm: $(wc -c < ~/afldb_admin.pub) bytes"; id' 2>&1 | tr -d '\r'); printf '%s\n' "$O" | L arm-carries-pub "arm carries the admin .pub as data (arm's own login, arm's key; CR stripped on the workstation, $(grep -c $'\r' "$KD/admin.pub") CR line(s) in the workstation file)"
pace
O=$(HX exec console "$AFP" < "$KD/apw" 2>&1); printf '%s\n' "$O" | L console "Phase 0 facts, pubkey swap, Phase 1 at the console stand-in"
grep -q 'R8P PHASE0 root-console=yes' <<< "$O" && res console-phase0 PASS "expect=root-console-session got=$(grep -m1 'loginuid' <<< "$O" | tr -s ' ') (docker exec stands in for the provider console; production's is UNKNOWN)" \
  || res console-phase0 FAIL "expect=root-console-session got=none"
grep -q 'R8P PHASE1 REFUSED (swap)' <<< "$O" && grep -q 'R8P PUBKEY-SWAP exit 1' <<< "$O" && ! grep -q 'UNEXPECTED' <<< "$O" \
  && res pubkey-swap PASS "expect=refused got=refused (a key arm substituted for the carried .pub was not installed; nothing created)" || res pubkey-swap FAIL "expect=refused got=$(grep 'R8P PHASE1\|PUBKEY' <<< "$O" | tr '\n' ' ')"
grep -q 'R8P PHASE1 REFUSED (optprefix)' <<< "$O" && grep -q 'R8P PUBKEY-OPTPREFIX exit 1' <<< "$O" && ! grep -q 'UNEXPECTED' <<< "$O" \
  && res pubkey-optprefix PASS "expect=refused got=refused (the real key behind an options prefix, same fingerprint, was not installed)" || res pubkey-optprefix FAIL "expect=refused got=$(grep 'R8P PHASE1\|OPTPREFIX' <<< "$O" | tr '\n' ' ')"
grep -q 'R8P PHASE1 CRLF-ACCEPTED (crlf)' <<< "$O" && grep -q 'R8P PUBKEY-CRLF exit 0' <<< "$O" && grep -q '1 line(s), 1 with a CR before the strip' <<< "$O" && ! grep -q 'UNEXPECTED' <<< "$O" \
  && res pubkey-crlf PASS "expect=accepted got=accepted (the key with a CRLF line end passes the machine test after one CR is stripped; nothing created)" || res pubkey-crlf FAIL "expect=accepted got=$(grep 'R8P PHASE1\|CRLF\|carried key' <<< "$O" | tr '\n' ' ')"
grep -q 'malformed or not the workstation key' <<< "$O" || res refusal-wording FAIL "expect=REFUSED text 'malformed or not the workstation key' got=$(grep -m1 'REFUSED' <<< "$O")"
grep -q 'R8P PHASE1 DONE (real)' <<< "$O" && grep -q "authorized_keys afldb-admin:afldb-admin 600 $AFP (1 line)" <<< "$O" \
  && res admin-bootstrap PASS "expect=afldb-admin-with-workstation-key got=$(grep -m1 '   afldb-admin:' <<< "$O" | cut -c1-200)" || res admin-bootstrap FAIL "expect=afldb-admin-with-workstation-key got=$(grep 'R8P PHASE1' <<< "$O" | tr '\n' ' ')"

# ------------------------------------------------------------------------------------------ Phase 1 verification from the workstation
pace
O=$({ cat "$KD/apw" "$KD/apw"; } | S admin r8p-admin 'id; sudo -k; sudo -S -p "" -v && echo "R8P SUDO-V ok"; sudo -S -p "" -l | sed -n "/may run/,\$p"' 2>&1 | tr -d '\r')
printf '%s\n' "$O" | L admin-login-1 "admin login 1: -F <cfg>, IdentitiesOnly, the admin key only, StrictHostKeyChecking=yes against the pinned host key"
grep -q '(afldb-admin)' <<< "$O" && grep -q 'R8P SUDO-V ok' <<< "$O" && grep -qE '\(ALL : ALL\) ALL' <<< "$O" \
  && res admin-login-1 PASS "expect=id+sudo-v+sudo-l got=$(head -1 <<< "$O" | cut -c1-120); sudo -v ok; (ALL : ALL) ALL" || res admin-login-1 FAIL "expect=id+sudo-v+sudo-l got=$(tr '\n' ' ' <<< "$O" | cut -c1-200)"
pace
O=$(S arm r8p-admin 'id' 2>&1 | tr -d '\r'); RC=$?; printf '%s\nexit %s\n' "$O" "$RC" | L admin-keys "arm's key offered for afldb-admin"
grep -q 'Permission denied' <<< "$O" && ! grep -q 'uid=' <<< "$O" && res admin-keys PASS "expect=arm-key-refused-for-admin got=$(grep -m1 'Permission denied' <<< "$O" | cut -c1-100)" \
  || res admin-keys FAIL "expect=arm-key-refused-for-admin got=$(tr '\n' ' ' <<< "$O" | cut -c1-160)"

# ------------------------------------------------------------------------------------------ staging over the admin path, Phase 2 before any change
pace
O=$(S admin r8p-admin 'umask 077; set -C; cat > ~/afldb-r8-stage.tar && echo "received $(wc -c < ~/afldb-r8-stage.tar) bytes"' < "$KD/stage.tar" 2>&1 | tr -d '\r'); printf '%s\n' "$O" | L stage-transfer "stage tar over the admin path"
pace
O=$(AS stage "$TAR_SHA" "$BSUMS" "$VSUMS" "$CSUMS" "$VFP" "$AFP" "$P4SUMS"); printf '%s\n' "$O" | L stage-and-checks-pre "admin root session: re-verify the tar, stage, Phase 2 checks before any change"
grep -q 'R8P STAGE OK' <<< "$O" && res stage PASS "expect=workstation-digests-match got=tar $TAR_SHA, three SHA256SUMS and the verify key equal the workstation values" || res stage FAIL "expect=workstation-digests-match got=$(grep 'STOP' <<< "$O" | head -2 | tr '\n' ' ')"
V=$(grep '^OWNER CHECKS RESULT' <<< "$O"); A2=$(grep '^CHECK A2 ' <<< "$O" | cut -c1-14)
[[ $V == "OWNER CHECKS RESULT BLOCKED"* ]] && grep -q '^CHECK B1 FAIL' <<< "$O" && grep -q '^CHECK B2 FAIL' <<< "$O" && [ "$A2" = "CHECK A2 PASS " ] \
  && res checks-pre PASS "expect=BLOCKED(arm-can-sudo) got=$V; $(grep '^CHECK B2 ' <<< "$O" | cut -c1-90); session independent ($A2)" || res checks-pre FAIL "expect=BLOCKED(arm-can-sudo) got=$V $A2"

# ------------------------------------------------------------------------------------------ the same through arm's login and arm's sudo
pace
ARMCMD='read -r PW; echo "-- as: $(id)"; printf "%s\n" "$PW" | sudo -S -p "" -k env -i PATH=/usr/sbin:/usr/bin /usr/bin/bash --noprofile --norc /opt/afldb-r8-armtest/checks/afldb-owner-checks.sh --admin afldb-admin; echo "R8P ARM-CHECKS exit $?"'
[ "$GUARD_B" = 1 ] && ARMCMD="$ARMCMD"'; printf "%s\n" "$PW" | sudo -S -p "" -k bash /opt/afldb-r8-armtest/backup/install-backup.sh /opt/afldb-r8-armtest/backup; echo "R8P ARM-INSTALL exit $?"'
O=$(S arm r8p-arm "$ARMCMD" < "$KD/armpw" 2>&1 | tr -d '\r'); printf '%s\n' "$O" | L arm-sudo "arm's login + arm's sudo: the owner checks, and (if guarded) install-backup.sh"
V=$(grep '^OWNER CHECKS RESULT' <<< "$O")
grep -q '^CHECK A2 FAIL' <<< "$O" && [[ $V == *BLOCKED*"session not independent"* ]] && res arm-sudo-checks PASS "expect=BLOCKED(A2) got=$V" || res arm-sudo-checks FAIL "expect=BLOCKED(A2) got=$V"
if [ "$GUARD_B" = 1 ]; then
  grep -q '^REFUSED: root session descends from arm' <<< "$O" && ! grep -q 'R8P ARM-INSTALL exit 0' <<< "$O" \
    && res arm-sudo-installer PASS "expect=REFUSED got=$(grep -m1 '^REFUSED' <<< "$O" | cut -c1-160)" || res arm-sudo-installer FAIL "expect=REFUSED got=$(grep 'ARM-INSTALL\|REFUSED\|INSTALL REFUSED' <<< "$O" | tr '\n' ' ' | cut -c1-200)"
else res arm-sudo-installer PENDING "expect=REFUSED got=guard-not-in-the-bytes-under-test (install-backup.sh has no 'REFUSED: root session descends from arm'); not run, so nothing was installed through arm"; fi
pace
O=$(HX exec nothing-installed 2>&1); printf '%s\n' "$O" | L nothing-installed "console: nothing installed after arm's attempt"
grep -q 'R8P NOTHING-INSTALLED yes' <<< "$O" && res nothing-installed-via-arm PASS "expect=nothing got=nothing (no account, group, drop-in or code directory)" || res nothing-installed-via-arm FAIL "expect=nothing got=$O"

# ------------------------------------------------------------------------------------------ Phase 3: installs through the admin path
pace
O=$(AS install "$AFP"); printf '%s\n' "$O" | L install "admin root session: Phase 3 installs, both checks, owner checks before the access change"
ex() { sed -n "s/^R8P $1 exit \\([0-9]*\\).*/\\1/p" <<< "$O" | tail -1; }
[ "$(ex INSTALL-BACKUP)" = 0 ] && [ "$(ex VBI-ROOT)" = 0 ] && grep -q '^BACKUP INSTALL RESULT PASS' <<< "$O" && res install-backup PASS "expect=install+BACKUP-INSTALL-PASS(root) got=install exit 0, verify-backup-install root exit 0" \
  || res install-backup FAIL "expect=install+PASS got=install $(ex INSTALL-BACKUP) vbi-root $(ex VBI-ROOT)"
M=$(sed -n 's/^R8P VBI-ARM exit [0-9]* mode=//p' <<< "$O")
[ "$(ex VBI-ARM)" = 0 ] && res verify-backup-as-arm PASS "expect=BACKUP-INSTALL-PASS(arm,no-startup-files) got=exit 0 mode=$M" || res verify-backup-as-arm FAIL "expect=PASS got=exit $(ex VBI-ARM) mode=$M"
[ "$ASARM" = 1 ] || res as-arm-mode PENDING "expect=verify-backup-install.sh --as-arm got=not-in-the-bytes-under-test (the explicit setpriv form ran instead)"
[ "$(ex INSTALL-VERIFY)" = 0 ] && [ "$(ex VVI)" = 0 ] && res install-verify PASS "expect=INSTALL-VERIFY+VERIFY-INSTALL-PASS got=install-verify exit 0, verify-verify-install exit 0" \
  || res install-verify FAIL "expect=PASS got=install-verify $(ex INSTALL-VERIFY) vvi $(ex VVI)"
V=$(grep '^OWNER CHECKS RESULT' <<< "$O" | tail -1)
[[ $V == "OWNER CHECKS RESULT BLOCKED"* ]] && grep -q '^CHECK B2 FAIL' <<< "$O" && res checks-post-install PASS "expect=BLOCKED(installs-alone-do-not-close-F1) got=$V" || res checks-post-install FAIL "expect=BLOCKED got=$V"

pace
fetch phase3   # 3.5, 3.6, 3.11, 3.12 as the owner saves them
# the counterexample's (b): 3.5, 3.6 and 3.11 were each saved with a BOOT-ID first line; plain extraction makes ONE file that starts
# with that line once (all three must carry the same value), then each file's remaining lines in order [HARNESS]
B35=$(head -n 1 "$(IN 3.5-verify-backup-install)"); B36=$(head -n 1 "$(IN 3.6-verify-backup-install-as-arm)"); B311=$(head -n 1 "$(IN 3.11-verify-verify-install)")
if [[ $B35 =~ ^BOOT-ID\ [0-9a-f]{32}$ ]] && [ "$B35" = "$B36" ] && [ "$B35" = "$B311" ]; then
  { printf '%s\n' "$B35"; tail -n +2 "$(IN 3.5-verify-backup-install)"; tail -n +2 "$(IN 3.6-verify-backup-install-as-arm)"; tail -n +2 "$(IN 3.11-verify-verify-install)"; } > "$(IN 3-reverify)"
  log "[HARNESS] in-3-reverify = '$B35' + tail -n +2 of 3.5, 3.6, 3.11 (each began with the same BOOT-ID line)"
else log "[HARNESS] in-3-reverify NOT built: the BOOT-ID first lines differ or are missing ($B35 | $B36 | $B311)"; : > "$(IN 3-reverify)"; fi
pace
WCALL 3.13-version version
grep -q '^OWNER VERDICT VERSION PASS transport=rehearsal host=afldb-prod role=prod' <<< "$WO" \
  && res wrapper-version PASS "expect=VERSION-PASS(afldb-prod) got=$(grep -m1 '^OWNER VERDICT VERSION PASS' <<< "$WO" | cut -c1-120); offhost: $(grep -m1 'role=offhost' <<< "$WO" | cut -c1-110)" \
  || res wrapper-version FAIL "expect=VERSION-PASS(afldb-prod) got=$(grep '^OWNER VERDICT' <<< "$WO" | tr '\n' ' ' | cut -c1-240)"
# a real gate verdict at this point (before Phase 4), for the acceptance counterexample: grammatical a2 arguments of a fixture
A2ARGS=(a2 accepted 000000000000-r8p-fixture r3:yes r4:yes 10:00 tue:deferred "inv:$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')")
pace
WCALL 3.13a-a2 "${A2ARGS[@]}"; A2X_PRE=$WRC
[ "$WRC" != 0 ] && [[ $(sed '/^[[:space:]]*$/d' <<< "$WO" | tail -n 1) == "OWNER VERDICT A2 STOP"* ]] \
  && res wrapper-a2-phase3 PASS "expect=A2-STOP(container) got=exit $WRC; $(grep -m1 '^OWNER VERDICT A2' <<< "$WO" | cut -c1-160)" \
  || res wrapper-a2-phase3 FAIL "expect=A2-STOP got=exit $WRC; $(grep '^OWNER VERDICT' <<< "$WO" | tr '\n' ' ' | cut -c1-200)"

# ------------------------------------------------------------------------------------------ Phase 4 (proposed; owner approval): change existing access
pace
O=$(AS phase4); printf '%s\n' "$O" | L phase4 "admin root session: Phase 4 through afldb-phase4.sh (4.0 entry, 4.1 and 4.2 as 4.0 printed them)"
P4STATE=$(sed -n 's/^PHASE4 STATE //p' <<< "$O" | head -n 1); P4SEAL=$(sed -n 's/^PHASE4 SEAL //p' <<< "$O" | head -n 1)
BOCMD=$(awk -v p="PHASE4 APPLY if 4.2 STOPs or 4.3 fails, back-out from [CON], also from a fresh console session: " 'index($0, p) == 1 {x = substr($0, length(p) + 1)} END {print x}' <<< "$O")
log "[HARNESS] 4.0 printed state $P4STATE seal $P4SEAL; 4.1 printed back-out: $BOCMD"
grep -q '^PHASE4 ENTRY RESULT PASS change=group-only ' <<< "$O" && [ "$(ex P4-ENTRY)" = 0 ] && [[ $P4STATE == /root/afldb-phase4/attempt-* && $P4SEAL =~ ^[0-9a-f]{64}$ ]] \
  && [[ $BOCMD == *" backout --state $P4STATE --seal $P4SEAL" ]] \
  && res phase4-entry PASS "expect=ENTRY-PASS(group-only) got=$(grep -m1 '^PHASE4 ENTRY RESULT' <<< "$O" | cut -c1-140); $(grep -m1 '^PHASE4 ENTRY match' <<< "$O" | cut -c1-90)" \
  || res phase4-entry FAIL "expect=ENTRY-PASS(group-only) got=$(grep -E '^PHASE4 ENTRY (RESULT|REFUSED)|R8P P' <<< "$O" | tr '\n' '|' | cut -c1-300)"
AE1=$(sed -n 's/^   access epoch after 4.1: //p' <<< "$O")
[ "$(ex P4-APPLY)" = 0 ] && grep -q '^PHASE4 APPLY RESULT PASS' <<< "$O" && grep -q '^   id arm: ' <<< "$O" && ! grep '^   id arm: ' <<< "$O" | grep -q '(sudo)' && [[ $AE1 =~ ^[0-9a-f]{32}$ ]] \
  && res phase4 PASS "expect=apply-as-printed:arm-removed-from-sudo,new-epoch got=$(grep -m1 '^   id arm: ' <<< "$O" | cut -c1-140); epoch $AE1 (before: $(sed -n 's/^   access epoch before 4.1: //p' <<< "$O"))" \
  || res phase4 FAIL "expect=apply-as-printed got=apply $(ex P4-APPLY); $(grep -m1 '^   id arm: ' <<< "$O"); epoch ${AE1:-none}"
grep -q '^PHASE4 VERIFY RESULT PASS' <<< "$O" && [ "$(ex P4-VERIFY)" = 0 ] \
  && res phase4-verify PASS "expect=VERIFY-PASS got=$(grep -m1 'check sudo-l' <<< "$O" | cut -c1-120)" \
  || res phase4-verify FAIL "expect=VERIFY-PASS got=$(grep -E '^PHASE4 VERIFY (RESULT|STOP)' <<< "$O" | tr '\n' '|' | cut -c1-300)"
pace
O=$(AS checks44 "$AFP"); printf '%s\n' "$O" | L login-2-checks44 "admin login 2 (new connection) after Phase 4: 4.4 owner checks, tee'd and handed over"
grep -q '^== admin root session step checks44' <<< "$O" && grep -q 'SUDO_USER=afldb-admin' <<< "$O" && res admin-login-2 PASS "expect=admin-login+sudo-after-phase4 got=$(grep -m1 'SUDO_USER' <<< "$O" | cut -c1-120)" || res admin-login-2 FAIL "expect=admin-login got=$(head -3 <<< "$O" | tr '\n' ' ')"
V=$(grep '^OWNER CHECKS RESULT' <<< "$O" | tail -1)
[ "$V" = "OWNER CHECKS RESULT PASS" ] && res checks-post-access PASS "expect=PASS got=$V" || res checks-post-access FAIL "expect=PASS got=$V; $(grep -E '^CHECK [A-Z0-9]+ (FAIL|UNKNOWN)' <<< "$O" | cut -c1-200 | tr '\n' '|')"
pace
O=$(AS reverify45); printf '%s\n' "$O" | L reverify45 "admin root session (new connection): 4.5 both installs re-verified, tee'd and handed over"
[ "$(ex VBI-ROOT)" = 0 ] && [ "$(ex VBI-ARM)" = 0 ] && [ "$(ex VVI)" = 0 ] && res reverify PASS "expect=both-install-checks-PASS got=vbi-root 0, vbi-arm 0, vvi 0" || res reverify FAIL "expect=PASS got=vbi-root $(ex VBI-ROOT) vbi-arm $(ex VBI-ARM) vvi $(ex VVI)"
pace
fetch phase4   # 4.4 and 4.5 as the owner saves them (the Phase 3 files again, unchanged)
[[ $(head -n 1 "$(IN 4.4-owner-checks)") =~ ^BOOT-ID\ [0-9a-f]{32}$ ]] && [ "$(head -n 1 "$(IN 4.4-owner-checks)")" = "$(head -n 1 "$(IN 4.5-reverify)")" ] && [ "$(sed '/^[[:space:]]*$/d' "$(IN 4.4-owner-checks)" | tail -n 1)" = "OWNER CHECKS RESULT PASS" ] \
  && res saved-4.4-4.5 PASS "expect=saved-files-copied-back got=4.4 $(sha256sum < "$(IN 4.4-owner-checks)" | cut -c1-16), 4.5 $(sha256sum < "$(IN 4.5-reverify)" | cut -c1-16) (both begin with the same BOOT-ID line; last line of 4.4: OWNER CHECKS RESULT PASS)" \
  || res saved-4.4-4.5 FAIL "expect=saved-files got=4.4 $(wc -c < "$(IN 4.4-owner-checks)" 2>&1) bytes, 4.5 $(wc -c < "$(IN 4.5-reverify)" 2>&1) bytes"
pace
WCALL 4.6-version version
grep -q '^OWNER VERDICT VERSION PASS transport=rehearsal host=afldb-prod role=prod' <<< "$WO" \
  && grep -q '^OWNER VERDICT VERSION STOP transport=rehearsal host=none role=offhost reason="no qualified off-host endpoint"' <<< "$WO" \
  && res wrapper-version-post PASS "expect=prod-PASS+offhost-STOP(no-qualified-endpoint) got=exit $WRC; $(grep '^OWNER VERDICT' <<< "$WO" | cut -c1-110 | tr '\n' '|')" \
  || res wrapper-version-post FAIL "expect=prod-PASS+offhost-STOP got=exit $WRC; $(grep '^OWNER VERDICT' <<< "$WO" | tr '\n' '|' | cut -c1-300)"
pace
WCALL 4.6a-a2 "${A2ARGS[@]}"; A2X_POST=$WRC
[ "$WRC" != 0 ] && [[ $(sed '/^[[:space:]]*$/d' <<< "$WO" | tail -n 1) == "OWNER VERDICT A2 STOP"* ]] \
  && res wrapper-a2-post PASS "expect=A2-STOP(container) got=exit $WRC; $(grep -m1 '^OWNER VERDICT A2' <<< "$WO" | cut -c1-160)" \
  || res wrapper-a2-post FAIL "expect=A2-STOP got=exit $WRC; $(grep '^OWNER VERDICT' <<< "$WO" | tr '\n' ' ' | cut -c1-200)"
pace
WCALL 4.6b-g0 g0 2026-11-28; G0X_POST=$WRC
[ "$WRC" != 0 ] && [[ $(sed '/^[[:space:]]*$/d' <<< "$WO" | tail -n 1) == "OWNER VERDICT G0 STOP"* ]] \
  && res wrapper-g0-post PASS "expect=G0-STOP got=exit $WRC; $(grep -m1 '^OWNER VERDICT G0' <<< "$WO" | cut -c1-200)" \
  || res wrapper-g0-post FAIL "expect=G0-STOP got=exit $WRC; $(grep '^OWNER VERDICT' <<< "$WO" | tr '\n' ' ' | cut -c1-200)"
pace
WCALL 4.6e-confirm version   # r10 round 2 (F1): the confirm version call, after the gate calls, immediately before acceptance

# ------------------------------------------------------------------------------------------ r9 acceptance checker (workstation, --rehearsal)
# has <list> <part>: the comma-separated failed= list names <part>
has() { [[ ",$1," == *",$2,"* ]]; }
# (a) accept-counterexample: the real Phase 3 outputs (3.12 BLOCKED, 3.5/3.6/3.11 PASS, 3.13 version PASS) and the real a2 verdict then
for g in release-g0 ng-pre; do
  ACC counterexample "$g" "$(IN 3.12-owner-checks)" "$(IN 3-reverify)" "$(IN 3.13-version)" "$(IN 3.13a-a2)" "$A2X_PRE" "$(IN 4.6e-confirm)"
  [ "$ARC" = 1 ] && [[ $AF == "GATE ACCEPT REHEARSAL ${g^^} NO-GO "* ]] && has "$AFAIL" owner-checks && has "$AFAIL" reverify && has "$AFAIL" version \
    && res "accept-counterexample-$g" PASS "expect=NO-GO(owner-checks,reverify,version among failed) got=exit $ARC failed=$AFAIL" \
    || res "accept-counterexample-$g" FAIL "expect=NO-GO(owner-checks,reverify) got=exit $ARC $(cut -c1-240 <<< "$AF")"
done
# (b) accept-post-phase4: the real 4.4, 4.5, 4.6 outputs and the real a2 verdict made after 4.6
ACC post-phase4 ng-pre "$(IN 4.4-owner-checks)" "$(IN 4.5-reverify)" "$(IN 4.6-version)" "$(IN 4.6a-a2)" "$A2X_POST" "$(IN 4.6e-confirm)"
[ "$ARC" = 1 ] && [[ $AF == "GATE ACCEPT REHEARSAL NG-PRE NO-GO "* ]] && [ "$AFAIL" = verdict ] \
  && res accept-post-phase4-ng-pre PASS "expect=NO-GO(failed=verdict only: A2 STOPs in a container) got=exit $ARC failed=$AFAIL; parts a-c: $(grep -E '^ACCEPT (owner-checks|reverify|version) ' <<< "$AO" | cut -d' ' -f2,3 | tr '\n' ',')" \
  || res accept-post-phase4-ng-pre FAIL "expect=NO-GO(failed=verdict only) got=exit $ARC $(cut -c1-240 <<< "$AF"); $(grep -E '^ACCEPT [a-z-]+ FAIL' <<< "$AO" | cut -c1-200 | tr '\n' '|')"
# r13 (Astra F-02): the release gate given the A2 call (mode=a2) also fails part (j), which reads the packet only from a header of the
# expected mode (g0); r12 took it from any header. The next case (the real g0 call) still fails version,verdict only.
ACC post-phase4 release-g0 "$(IN 4.4-owner-checks)" "$(IN 4.5-reverify)" "$(IN 4.6-version)" "$(IN 4.6a-a2)" "$A2X_POST" "$(IN 4.6e-confirm)"
[ "$ARC" = 1 ] && [[ $AF == "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO "* ]] && [ "$AFAIL" = version,verdict,wrapper ] \
  && res accept-post-phase4-release-g0 PASS "expect=NO-GO(failed=version,verdict,wrapper: off-host unqualified, an A2 call given to the G0 gate; owner-checks,reverify PASS) got=exit $ARC failed=$AFAIL" \
  || res accept-post-phase4-release-g0 FAIL "expect=NO-GO(version) got=exit $ARC $(cut -c1-240 <<< "$AF")"
# the same with the release gate's own verdict, the real g0 call after 4.6 (it STOPs: no qualified off-host endpoint)
ACC post-phase4-g0 release-g0 "$(IN 4.4-owner-checks)" "$(IN 4.5-reverify)" "$(IN 4.6-version)" "$(IN 4.6b-g0)" "$G0X_POST" "$(IN 4.6e-confirm)"
[ "$ARC" = 1 ] && [[ $AF == "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO "* ]] && [ "$AFAIL" = version,verdict ] \
  && res accept-post-phase4-release-g0-g0verdict PASS "expect=NO-GO(failed=version,verdict: off-host unqualified; owner-checks,reverify PASS) got=exit $ARC failed=$AFAIL" \
  || res accept-post-phase4-release-g0-g0verdict FAIL "expect=NO-GO(version) got=exit $ARC $(cut -c1-240 <<< "$AF")"

# ------------------------------------------------------------------------------------------ fail-closed cases (console stand-in)
pace
O=$(HX exec fc "$AFP" 2>&1); printf '%s\n' "$O" | L fail-closed "console: fail-closed cases, each reverted"
blk() { awk -v c="$1" '$0 ~ "^---- owner checks from the console stand-in \\(case " c "\\)" {on=1; next} on && /^---- owner checks from the console/ {on=0} on' <<< "$O"; }
B=$(blk pg-superuser)
grep -q '^OWNER CHECKS RESULT BLOCKED' <<< "$B" && grep -q '^CHECK D1 FAIL.*afldb_owner' <<< "$B" && grep -q '^CHECK D4 FAIL.*afldb_owner' <<< "$B" \
  && res fc-pg-superuser PASS "expect=BLOCKED(D1,D4 name afldb_owner) got=$(grep '^OWNER CHECKS RESULT' <<< "$B")" || res fc-pg-superuser FAIL "expect=BLOCKED(D1,D4) got=$(grep -E '^CHECK D[14] |^OWNER CHECKS' <<< "$B" | cut -c1-120 | tr '\n' '|')"
B=$(blk group-writable)
grep -q '^OWNER CHECKS RESULT BLOCKED' <<< "$B" && grep -q '^CHECK E2 FAIL.*/usr/local/lib/afldb-verify' <<< "$B" \
  && res fc-group-writable PASS "expect=BLOCKED(E2 names /usr/local/lib/afldb-verify) got=$(grep '^OWNER CHECKS RESULT' <<< "$B")" || res fc-group-writable FAIL "expect=BLOCKED(E2) got=$(grep -E '^CHECK E2 |^OWNER CHECKS' <<< "$B" | cut -c1-160 | tr '\n' '|')"
B=$(blk no-admin)
grep -q '^OWNER CHECKS RESULT BLOCKED' <<< "$B" && grep -q '^CHECK F5 FAIL.*no authorised key' <<< "$B" && grep -q '^CHECK F1 FAIL.*does not exist' <<< "$B" && grep -q 'R8P FC no-admin-nosuch checks-exit 1' <<< "$O" \
  && res fc-no-admin PASS "expect=BLOCKED(F5 no key; F1 no account) got=both BLOCKED" || res fc-no-admin FAIL "expect=BLOCKED(F1,F5) got=$(grep -E '^CHECK F[15] |^OWNER CHECKS' <<< "$B" | cut -c1-120 | tr '\n' '|')"
B=$(blk pg-nologin-super)
grep -q '^OWNER CHECKS RESULT BLOCKED' <<< "$B" && grep -q '^CHECK D1 FAIL.*afldb_owner=>r8p_super' <<< "$B" && grep -q '^CHECK D4 FAIL.*afldb_owner(super.*roles: true|.*r8p_super' <<< "$B" \
  && res fc-pg-nologin-super PASS "expect=BLOCKED(D1,D4 name afldb_owner via r8p_super) got=$(grep '^OWNER CHECKS RESULT' <<< "$B")" || res fc-pg-nologin-super FAIL "expect=BLOCKED(D1,D4 via r8p_super) got=$(grep -E '^CHECK D[14] |^OWNER CHECKS' <<< "$B" | cut -c1-200 | tr '\n' '|')"
B=$(blk admin-key-option)
grep -q '^OWNER CHECKS RESULT BLOCKED' <<< "$B" && grep -q '^CHECK F5 FAIL.*not a bare key line' <<< "$B" \
  && res fc-admin-key-option PASS "expect=BLOCKED(F5 options prefix) got=$(grep '^OWNER CHECKS RESULT' <<< "$B")" || res fc-admin-key-option FAIL "expect=BLOCKED(F5) got=$(grep -E '^CHECK F5 |^OWNER CHECKS' <<< "$B" | cut -c1-160 | tr '\n' '|')"
B=$(blk admin-extra-key)
grep -q '^OWNER CHECKS RESULT BLOCKED' <<< "$B" && grep -q '^CHECK F5 FAIL.*2 authorised key lines' <<< "$B" \
  && res fc-admin-extra-key PASS "expect=BLOCKED(F5 two key lines) got=$(grep '^OWNER CHECKS RESULT' <<< "$B")" || res fc-admin-extra-key FAIL "expect=BLOCKED(F5) got=$(grep -E '^CHECK F5 |^OWNER CHECKS' <<< "$B" | cut -c1-160 | tr '\n' '|')"
B=$(blk c3-gw-other)
grep -qx 'OWNER CHECKS RESULT PASS' <<< "$B" && grep -q '^CHECK C3 PASS.*/opt/r8p-gw(root:r8pgrp:775)' <<< "$B" \
  && res fc-c3-gw-other PASS "expect=PASS(C3 reports /opt/r8p-gw root:r8pgrp:775, arm not in the group) got=$(grep '^OWNER CHECKS RESULT' <<< "$B")" || res fc-c3-gw-other FAIL "expect=PASS(C3 reports) got=$(grep -E '^CHECK C3 |^CHECK [A-Z0-9]+ (FAIL|UNKNOWN)|^OWNER CHECKS' <<< "$B" | cut -c1-400 | tr '\n' '|')"
B=$(blk c3-gw-arm)
grep -q '^OWNER CHECKS RESULT BLOCKED' <<< "$B" && grep -q '^CHECK C3 FAIL.*/opt/r8p-gw is group-writable by a group arm is in' <<< "$B" \
  && res fc-c3-gw-arm PASS "expect=BLOCKED(C3 /opt/r8p-gw group-writable by arm's group) got=$(grep '^OWNER CHECKS RESULT' <<< "$B")" || res fc-c3-gw-arm FAIL "expect=BLOCKED(C3) got=$(grep -E '^CHECK C3 |^OWNER CHECKS' <<< "$B" | cut -c1-300 | tr '\n' '|')"
B=$(blk control)
grep -qx 'OWNER CHECKS RESULT PASS' <<< "$B" && res control-after-revert PASS "expect=PASS got=OWNER CHECKS RESULT PASS (console session; every mutation reverted)" || res control-after-revert FAIL "expect=PASS got=$(grep -E '^CHECK [A-Z0-9]+ (FAIL|UNKNOWN)|^OWNER CHECKS' <<< "$B" | cut -c1-160 | tr '\n' '|')"

# ------------------------------------------------------------------------------------------ r11 hold-blocks-backout (console stand-in)
# E and B as the adm-hold block takes them from the GATE ACCEPT GO line (access-epoch=, boot=). A rehearsal has no GO line (A2/G0 STOP
# in a container), so: E = AE1, the epoch 4.1 (apply) recorded, which must equal the saved 4.4 ACCESS-EPOCH line (the access-epoch= a
# GO from these files would carry); B = the saved 4.4 BOOT-ID line (the checker requires it equal to 4.5's and to the version call's
# boot, i.e. the GO line's boot=). BOCMD is the back-out 4.1 printed, as printed.
BOOT=$(sed -n '1s/^BOOT-ID \([0-9a-f]\{32\}\)$/\1/p' "$(IN 4.4-owner-checks)"); SAE=$(sed -n '2s/^ACCESS-EPOCH //p' "$(IN 4.4-owner-checks)")
log "[HARNESS] hold values: E=AE1 $AE1 (saved 4.4 ACCESS-EPOCH $SAE); B=$BOOT (saved 4.4 BOOT-ID line)"
if [[ $AE1 =~ ^[0-9a-f]{32}$ && $BOOT =~ ^[0-9a-f]{32}$ ]] && [ "$SAE" = "$AE1" ] && [ -n "$BOCMD" ]; then
  pace
  O=$(printf '%s\n' "$BOCMD" | HX exec hold-blocks-backout "$AE1" "$BOOT" 2>&1); printf '%s\n' "$O" | L hold-blocks-backout "console: the adm-hold block (E=AE1 $AE1, B=saved 4.4 BOOT-ID $BOOT) ACTIVE while the back-out 4.1 printed runs as printed"
  HID=$(sed -n 's/^R8P HOLD-ID //p' <<< "$O" | head -n 1)
  HSB=$(ex 'HB HOLD-STATUS-BEFORE'); HBO=$(ex 'HB BACKOUT'); HSA=$(ex 'HB HOLD-STATUS-AFTER'); HHX=$(ex 'HB HOLD')
  HREL=$(grep -m1 '^PHASE4 HOLD RELEASED ' <<< "$O")
  HGOT="hold=$(grep -q "^PHASE4 HOLD ACTIVE hold-id=$HID epoch=$AE1 boot=$BOOT " <<< "$O" && [[ $HID =~ ^[0-9a-f]{16}$ ]] && echo "ACTIVE($HID)" || echo not-active) hold-status=exit:${HSB:-none} backout=exit:${HBO:-none}($(grep -q '^PHASE4 BACKOUT RESULT REFUSED an access hold is active' <<< "$O" && echo REFUSED-hold || grep -m1 -o '^PHASE4 BACKOUT RESULT [A-Z]*' <<< "$O")) epoch=$(grep -q '^R8P HB EPOCH identical' <<< "$O" && echo identical || echo DIFFERS) facts=$(grep -q '^R8P HB FACTS identical' <<< "$O" && echo identical || echo DIFFER) hold-status-after=exit:${HSA:-none} released=$(sed -n 's/.* \(refused-changes=[0-9]* command-exit=[a-z0-9]*\).*/\1/p' <<< "$HREL") hold-exit=${HHX:-none}"
  [[ $HGOT == "hold=ACTIVE($HID) hold-status=exit:0 backout=exit:1(REFUSED-hold) epoch=identical facts=identical hold-status-after=exit:0 released=refused-changes=1 command-exit=none hold-exit=0" ]] \
    && [[ $HREL == "PHASE4 HOLD RELEASED hold-id=$HID epoch=$AE1 from="* ]] \
    && res hold-blocks-backout PASS "expect=hold=ACTIVE,hold-status=exit:0,backout=exit:1(REFUSED),epoch=identical,released(refused-changes=1),hold-exit=0 got=$HGOT" \
    || res hold-blocks-backout FAIL "expect=hold=ACTIVE,hold-status=exit:0,backout=exit:1(REFUSED),epoch=identical,released(refused-changes=1),hold-exit=0 got=$HGOT; $(grep -E '^PHASE4 (HOLD|BACKOUT) (REFUSED|RESULT|FAIL|STATUS)|^STOP|R8P HOLD aborted' <<< "$O" | tr '\n' '|' | cut -c1-400)"
else res hold-blocks-backout FAIL "expect=hold-values got=AE1=${AE1:-none} saved-4.4-epoch=${SAE:-none} boot=${BOOT:-none} bocmd=${BOCMD:+present}; not run"; fi

# ------------------------------------------------------------------------------------------ r9 Phase 4 back-out (console stand-in), after every scenario above
pace
O=$(printf '%s\n' "$BOCMD" | HX exec phase4-backout 2>&1); printf '%s\n' "$O" | L phase4-backout "console (fresh session): the back-out command 4.1 printed, as printed"
AE2=$(sed -n 's/^   access epoch after: //p' <<< "$O")
grep -q '^PHASE4 BACKOUT RESULT PASS' <<< "$O" && [ "$(ex P4-BACKOUT)" = 0 ] && grep '^   id arm: ' <<< "$O" | grep -q '(sudo)' \
  && grep -q "^PHASE4 BACKOUT VOID: STOP: every saved 4.4, 4.5 and 4.6 output and every gate verdict made before this moment is VOID" <<< "$O" && [[ $AE2 =~ ^[0-9a-f]{32}$ && $AE2 != "$AE1" ]] \
  && res phase4-backout PASS "expect=BACKOUT-PASS(arm back in sudo, sudo -l as before) got=$(grep -m1 '^PHASE4 BACKOUT RESULT' <<< "$O" | cut -c1-120); $(grep -m1 '^   id arm: ' <<< "$O" | cut -c1-120)" \
  || res phase4-backout FAIL "expect=BACKOUT-PASS got=$(grep -E '^PHASE4 BACKOUT|R8P P4-BACKOUT|^STOP' <<< "$O" | tr '\n' '|' | cut -c1-300)"

# ------------------------------------------------------------------------------------------ r11 hold-void-after-change (console stand-in)
# the back-out above recorded AE2: a GO of AE1 is VOID at the hold (exit 1, nothing held); a GO of AE2 (same boot) holds and releases.
if [[ $AE2 =~ ^[0-9a-f]{32}$ && $AE1 =~ ^[0-9a-f]{32}$ && $BOOT =~ ^[0-9a-f]{32}$ ]]; then
  pace
  O=$(HX exec hold-void-after-change "$AE1" "$AE2" "$BOOT" < /dev/null 2>&1); printf '%s\n' "$O" | L hold-void-after-change "console: the adm-hold block after the back-out, with E=AE1 $AE1 then E=AE2 $AE2 (B=$BOOT)"
  HID=$(sed -n 's/^R8P HOLD-ID //p' <<< "$O" | head -n 1); HREL=$(grep -m1 '^PHASE4 HOLD RELEASED ' <<< "$O")
  V1=$(ex 'HV HOLD-E1'); VS=$(ex 'HV HOLD-STATUS'); V2=$(ex 'HV HOLD-E2'); VA=$(ex 'HV HOLD-STATUS-AFTER')
  HGOT="hold(AE1)=exit:${V1:-none}($(grep -q "^PHASE4 HOLD REFUSED: VOID: the live access epoch is $AE2, not the GO's $AE1" <<< "$O" && echo REFUSED-VOID || echo no-VOID-line)) hold(AE2)=$(grep -q "^PHASE4 HOLD ACTIVE hold-id=$HID epoch=$AE2 boot=$BOOT " <<< "$O" && [[ $HID =~ ^[0-9a-f]{16}$ ]] && echo "ACTIVE($HID)" || echo not-active) hold-status=exit:${VS:-none} released=$(sed -n 's/.* \(refused-changes=[0-9]* command-exit=[a-z0-9]*\).*/\1/p' <<< "$HREL") hold(AE2)-exit=${V2:-none} hold-status-after=exit:${VA:-none}($(grep -q '^PHASE4 HOLD STATUS NONE' <<< "$O" && echo NONE || echo not-NONE))"
  [[ $HGOT == "hold(AE1)=exit:1(REFUSED-VOID) hold(AE2)=ACTIVE($HID) hold-status=exit:0 released=refused-changes=0 command-exit=none hold(AE2)-exit=0 hold-status-after=exit:1(NONE)" ]] \
    && [[ $HREL == "PHASE4 HOLD RELEASED hold-id=$HID epoch=$AE2 from="* ]] && ! grep -q "^PHASE4 HOLD ACTIVE .*epoch=$AE1 " <<< "$O" \
    && res hold-void-after-change PASS "expect=hold(AE1)=exit:1(REFUSED-VOID),hold(AE2)=ACTIVE->RELEASED(exit 0) got=$HGOT" \
    || res hold-void-after-change FAIL "expect=hold(AE1)=exit:1(REFUSED-VOID),hold(AE2)=ACTIVE->RELEASED(exit 0) got=$HGOT; $(grep -E '^PHASE4 HOLD (REFUSED|FAIL|RELEASED|STATUS)|^STOP|R8P HOLD aborted' <<< "$O" | tr '\n' '|' | cut -c1-400)"
else res hold-void-after-change FAIL "expect=hold-values got=AE1=${AE1:-none} AE2=${AE2:-none} boot=${BOOT:-none}; not run"; fi

# ------------------------------------------------------------------------------------------ r10 access-change (Astra case 3): the back-out
# above is a same-boot access change made after the saved 4.4-4.6 PASS. Its printed VOID line stops progress (asserted above); a new
# 4.6 and a new gate verdict, judged with the SAVED 4.4/4.5, are NO-GO failed=access; fresh 4.4 checks are BLOCKED and NO-GO.
pace
WCALL 4.6c-version version
pace
WCALL 4.6d-a2 "${A2ARGS[@]}"; A2X_C=$WRC
ACC access-change ng-pre "$(IN 4.4-owner-checks)" "$(IN 4.5-reverify)" "$(IN 4.6c-version)" "$(IN 4.6d-a2)" "$A2X_C" "$(IN 4.6c-version)"
[ "$ARC" = 1 ] && [[ $AF == "GATE ACCEPT REHEARSAL NG-PRE NO-GO "* ]] && has "$AFAIL" access \
  && grep -q '^ACCEPT access FAIL VOID: an access change was recorded after the saved 4.4' <<< "$AO" && grep -q "access-epoch=$AE2" "$(IN 4.6c-version)" \
  && res access-change-saved-void PASS "expect=NO-GO(access: saved 4.4/4.5 epoch $AE1, new 4.6 epoch $AE2) got=exit $ARC failed=$AFAIL; $(grep -m1 '^ACCEPT access ' <<< "$AO" | cut -c1-160)" \
  || res access-change-saved-void FAIL "expect=NO-GO(access) got=exit $ARC $(cut -c1-200 <<< "$AF"); $(grep -m1 '^ACCEPT access ' <<< "$AO" | cut -c1-200)"
# r10 round 2 (independent review F1): ALL FOUR saved parts from before the back-out (4.4, 4.5, 4.6, the A-2 call, epoch AE1) and only
# the confirm call after it (4.6c, epoch AE2): NO-GO failed=access, which r10 round 1 could not see from the four saved files alone
ACC access-change-all-saved ng-pre "$(IN 4.4-owner-checks)" "$(IN 4.5-reverify)" "$(IN 4.6-version)" "$(IN 4.6a-a2)" "$A2X_POST" "$(IN 4.6c-version)"
[ "$ARC" = 1 ] && has "$AFAIL" access && grep -q '^ACCEPT access FAIL VOID: an access change was recorded after the saved 4.4' <<< "$AO" \
  && grep -q "access-epoch=$AE1" "$(IN 4.6-version)" && grep -q "access-epoch=$AE1" "$(IN 4.6a-a2)" && grep -q "access-epoch=$AE2" "$(IN 4.6c-version)" \
  && res access-change-all-saved-void PASS "expect=NO-GO(access: 4.4-4.6 and the gate verdict all epoch $AE1, confirm $AE2) got=exit $ARC failed=$AFAIL" \
  || res access-change-all-saved-void FAIL "expect=NO-GO(access) got=exit $ARC $(cut -c1-200 <<< "$AF"); $(grep -m1 '^ACCEPT access ' <<< "$AO" | cut -c1-200)"
pace
O=$(AS checks44 "$AFP" 4.4r-owner-checks); printf '%s\n' "$O" | L checks44r "admin root session: fresh 4.4 after the back-out"
pace
fetch access-change
V=$(grep '^OWNER CHECKS RESULT' "$(IN 4.4r-owner-checks)" | tail -1)
ACC access-change-fresh ng-pre "$(IN 4.4r-owner-checks)" "$(IN 4.5-reverify)" "$(IN 4.6c-version)" "$(IN 4.6d-a2)" "$A2X_C" "$(IN 4.6c-version)"
[[ $V == "OWNER CHECKS RESULT BLOCKED "* ]] && [ "$(sed -n 2p "$(IN 4.4r-owner-checks)")" = "ACCESS-EPOCH $AE2" ] && [ "$ARC" = 1 ] && has "$AFAIL" owner-checks \
  && res access-change-fresh-blocked PASS "expect=fresh-4.4-BLOCKED,NO-GO(owner-checks) got=$V; $(grep -E '^CHECK B[12] FAIL' "$(IN 4.4r-owner-checks)" | cut -c1-60 | tr '\n' '|'); exit $ARC failed=$AFAIL" \
  || res access-change-fresh-blocked FAIL "expect=BLOCKED+NO-GO got=$V; exit $ARC failed=$AFAIL"

# ------------------------------------------------------------------------------------------ identities and secret hygiene
pace
O=$(cat "$LOGS/$RID"-*.log | HX exec final 2>&1); printf '%s\n' "$O" | L identities "console: id of every identity, fixture-password scan of every log"
n1=$(grep -c "R8P SECRET-SCAN fixture-password-occurrences 0" <<< "$O")
n2=$(cat "$LOGS/$RID"-*.log | grep -c -F -f <(cat "$KD/apw" "$KD/armpw"))
n3=$(cat "$LOGS/$RID"-*.log | grep -c 'PRIVATE KEY')
[ "$n1" = 1 ] && [ "$n2" = 0 ] && [ "$n3" = 0 ] && res no-secrets PASS "expect=0 got=fixture DSN password 0, admin/arm passwords 0, private key blocks 0 in every log" || res no-secrets FAIL "expect=0 got=fixture-scan-ok=$n1 passwords=$n2 private-keys=$n3"

# ------------------------------------------------------------------------------------------ result (cleanup runs on exit)
if [ "$BAD" = 0 ] && [ "$PEND" = 0 ]; then say "R8 PROCEDURE HARNESS RESULT PASS"
else say "R8 PROCEDURE HARNESS RESULT FAIL ($BAD failed, $PEND pending)"; fi
[ "$BAD" = 0 ] && [ "$PEND" = 0 ]
