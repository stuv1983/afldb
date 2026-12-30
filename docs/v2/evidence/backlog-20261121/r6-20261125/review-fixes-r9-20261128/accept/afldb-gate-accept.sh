#!/usr/bin/env bash
# afldb-gate-accept.sh (R6 r9, review blocker 2; R9-F-1 fix): the owner's WORKSTATION acceptance check for release G0 and R6
# NG-PRE. Read-only: it reads the saved outputs named below and its own git clone, and writes nothing but stdout. r11: it
# contacts exactly ONE host, read-only: part (i) runs `git ls-remote` against the authority remote (production: always
# https://github.com/stuv1983/afldb.git) for two refs; it fetches nothing and writes nothing into the clone. A rehearsal without
# --authority-remote contacts no host.
#   bash afldb-gate-accept.sh --gate release-g0|ng-pre \
#     --owner-checks <saved 4.4 output> --reverify <saved 4.5 output> --version <saved 4.6 output> \
#     --verdict <saved wrapper output of the gate call> --verdict-exit <the wrapper's exit status> \
#     --confirm <saved wrapper output of a version call made AFTER the gate call, immediately before this check> \
#     --wrapper-packet <P_VERIFY> \
#     [--pin-rev <rev>] [--rehearsal [--now <UTC>] [--authority-remote <url> [--authority-ref <ref>] [--authority-record <ref>]]]
# GO needs ALL of:
#  (a) owner checks after Phase 4: first line "BOOT-ID <32 hex>" (printed by root in [ADM-ROOT] before the check), one header
#      "== afldb-owner-checks (R6 r8) <ts> host=afldb-prod as uid=0", every CHECK line PASS, each required id present (B1, B2, B3
#      among them), and exactly one "OWNER CHECKS RESULT" line, which is the last line and is exactly "OWNER CHECKS RESULT PASS";
#  (b) both installs re-verified: first line "BOOT-ID <32 hex>", then in this order verify-backup-install.sh (root) ending
#      "BACKUP INSTALL RESULT PASS", the same with --as-arm ending "BACKUP INSTALL RESULT PASS (as arm via setpriv, no login: <id>)"
#      with no sudo/admin/wheel group in <id>, and verify-verify-install.sh --role prod ending "VERIFY-INSTALL RESULT PASS";
#  (c) a wrapper "version" call made after (a) and (b): "OWNER VERDICT VERSION PASS ... host=afldb-prod role=prod nonce=N",
#      bound to the authenticated "AFLDB-VERIFY RESULT VERSION PASS nonce=N host=afldb-prod boot=K ... at=T" line; T is production's
#      clock, as are the (a) and (b) header times. Its bundle equals the one (b) re-verified, and its boot K equals the BOOT-ID of
#      (a) and of (b): that binds the self-printed (a) and (b) to the authenticated production host. release-g0 also needs exactly
#      one off-host "OWNER VERDICT VERSION PASS transport=... host=<H> role=offhost nonce=... qualification=pinned qual-sha256=<Q>"
#      (FIXTURE instead of pinned in a rehearsal); for ng-pre the off-host line is information only. A (c) whose own lines pass is
#      still FAIL when (a) or (b) failed, and says so;
#  (d) the gate verdict made after (c): its last line is "OWNER VERDICT G0 PASS transport=..." (release-g0) or
#      "OWNER VERDICT A2 PASS transport=..." (ng-pre), it is the only line that begins "OWNER VERDICT", the exit status is 0, and
#      the authenticated RESULT line of the same nonce (G0a for G0) has host=afldb-prod, the same at=, boot=K and the (b) bundle.
#      A G0 PASS must name the same off-host endpoint and qualification (offhost=<H> ... qualification=pinned qual-sha256=<Q>).
#      An A2 STOP is NO-GO whatever its backup-origin= says;
#  (e) fresh: the verdict's at= (g0a-at= for G0) is at most 3 h after EACH of (a) and (b) (the owner-checks header; the first
#      re-verification header), so the older of the two decides, and this check runs at most 1 h
#      after that at=, by this workstation's clock (date -u; a verdict more than 5 min in its future is refused as clock skew).
# Only lines that BEGIN with the expected text count: the wrapper prefixes relayed text "[relayed, neutralised] ". Only the exact
# token "transport=production" (then a space or the end of the line) is production; "production-stub" and the like are refused.
# transport=rehearsal is NO-GO unless --rehearsal is given; with --rehearsal every input must be rehearsal and the final line
# begins "GATE ACCEPT REHEARSAL", which no runbook accepts. --now (a test clock) is refused without --rehearsal.
# An input with a line that begins "[FIXTURE r9]" (the marker of the committed test fixtures) is refused.
# r10 (Astra cases 2 and 3; 28 Nov 2026):
#  (f) ACCESS EPOCH: the second line of (a) and of (b) is "ACCESS-EPOCH <32 hex>" (printed by root, like BOOT-ID, from
#      /var/lib/afldb-access/epoch), and the authenticated production RESULT lines of (c) and (d) end access-epoch=<the same value>.
#      afldb-phase4.sh writes a NEW epoch before every apply and back-out it performs and on every `invalidate` the owner records for
#      an access change made outside it. A differing value means an access change after the saved 4.4: 4.4, 4.5, 4.6 and every gate
#      verdict made before it are VOID, even on the same boot and inside the 3 h window, and only all three steps plus a new gate
#      call can give GO. A missing line or a value that is not 32 hex is NO-GO;
#  (g) release-g0, production: --pin-rev <rev> is REQUIRED and names the reviewed, committed revision whose `git archive` export ran
#      the wrapper; this checker reads the pin `git show <rev>:<R9>/offhost/QUALIFIED-ENDPOINT` from ITS OWN clone and requires its
#      sha256 to equal the qual-sha256 of (c) and (d). An uncommitted, edited or absent pin, or a revision without one (an "old
#      export"), is NO-GO. In a rehearsal --pin-rev is optional and checked when given.
#      r10 round 2 (independent review F2): the pin at --pin-rev must also be byte-equal to the pin at this clone's HEAD, so a pin
#      the owner later revoked (deleted or replaced in a newer reviewed commit) no longer passes with its old --pin-rev. Run the
#      checker in the owner's clone with the current reviewed head checked out. r11: that head is now verified against the
#      authority by (i), and --pin-rev must be on the reviewed history.
#      r11 round 2 (independent review F1): the pin alone does not bind the export. Whenever --pin-rev is given (production and
#      rehearsal), the wrapper packet $R7/verify (review-fixes-r7-20261128/verify) must have the SAME git tree id at --pin-rev as
#      at HEAD (git rev-parse <rev>:<path>), else failed=pin: an export of an older --pin-rev whose wrapper was later superseded
#      at the reviewed head (pin file unchanged) no longer passes. Only the packet tree and the pin file are compared, not the
#      whole $R9/offhost directory (it also holds documents). An INFO line prints both tree ids.
#  (h) CONFIRM (r10 round 2, independent review F1): (a)-(d) are saved files, so an access change made after ALL of them (a
#      back-out or `invalidate` after the gate call) is invisible in them. --confirm is a wrapper "version" call made AFTER the gate
#      verdict, immediately before this check: its authenticated production RESULT must be after the verdict's at=, on the same
#      boot, with the (b) bundle, at most 10 min before this check (by this workstation's clock; 5 min skew allowed), and its
#      access-epoch joins (f). So an access change at any time before the confirm call gives failed=access. A change made after the
#      confirm call is outside what a saved transcript can show: the procedure makes this check immediately after the confirm
#      call and acts on GO at once, and any afldb-phase4.sh action after it prints VOID for this GO too. (h) is judged only when
#      (d) passed (the result is NO-GO otherwise).
# r11 (29 Nov 2026; owner requirement "make revocation effective at acceptance"): (g)'s HEAD comparison is between two LOCAL
# values, so a clone left at an old commit A authorises itself after the pin was revoked at B. Part (i) binds this run to the
# authority, for BOTH gates in production:
#  (i) AUTHORITY: the authority is the remote https://github.com/stuv1983/afldb.git; the authoritative ref is refs/heads/main;
#      the review record is the tag refs/tags/afldb-gate-reviewed on that remote, whose (peeled) commit is the reviewed revision.
#      The owner reviews by moving that tag to the reviewed commit; revoking or superseding a pin is a new reviewed commit plus
#      moving the tag. (1) This checker's directory is in a git work tree; CHK = its full HEAD. (2) The running checker file and
#      SHA256SUMS beside it are byte-identical (git hash-object --no-filters) to their blobs at HEAD, and that SHA256SUMS lists the
#      running checker's sha256: else "the checker being run is not the checkout's committed bytes". (3) `git ls-remote` of the ref
#      and the record (GIT_TERMINAL_PROMPT=0, 60 s timeout, only the remote's own protocol allowed; no url.*.insteadOf may rewrite
#      it and, for https, no sslVerify=false and none of GIT_SSL_NO_VERIFY (set at all, even empty: git then skips verification),
#      GIT_SSL_CAINFO or GIT_SSL_CAPATH in the environment): unreachable, timed out, an error, or a ref or record absent or
#      ambiguous is FAIL. Residual: configuration-level http.sslCAInfo / http.sslCAPath, http.proxy and credential helpers are
#      the owner's own git configuration and are trusted as configured.
#      (4) The ref tip must equal the record's commit (else "unreviewed tip"). (5) CHK must equal the record's commit (else "stale
#      checkout"). So a stale checkout, an unreviewed tip, an unreachable authority and any disagreement give NO-GO, and a stale
#      copy cannot pass by comparing two local values. PASS prints
#      "ACCEPT authority PASS checker-rev=<40> ref=<ref>@<40> record=<record>@<40> remote=<url>" and the GO line carries
#      checker-rev=<40> authority-record=<40>. When (i) passed, (g) also requires --pin-rev to be the reviewed commit or an
#      ancestor of it (git merge-base --is-ancestor).
#      Rehearsal: --authority-remote <file:// or https:// url> enables (i) against that remote (--authority-ref and
#      --authority-record override the two ref names); without it a rehearsal prints "INFO authority: not checked (rehearsal
#      without --authority-remote)". Production refuses all three flags (exit 2). Test hook: when the environment variable
#      AFLDB_ACCEPT_AUTHORITY_STUB is set (even empty), a production run uses its value as the authority remote, prints what it
#      verified, and part authority ALWAYS FAILS ("stub: ..."), so the stub can never give GO (it is ignored in a rehearsal).
#      Nothing else can name a production authority. A checker copy older than r11 has no part (i): its GO line has no
#      checker-rev= or authority-record=, so a GO line without both is not an r11 acceptance.
# r12 (29 Nov 2026, F1, Astra OPEN 2; OPEN pending Astra's re-review): W1 and W1c used identical saved inputs, because nothing in
# them identified the workstation wrapper packet. The r12 wrapper verifies its own packet before every call and records its digest:
#  (j) WRAPPER: for BOTH gates, production and rehearsal, the reviewed packet digest RPK is the sha256 of the blob
#      HEAD:$R7VPATH/SHA256SUMS of this checker's own clone (HEAD is the authority-verified reviewed commit when (i) passed); absent
#      is failed=wrapper. 4.6 (--version), the gate verdict and the confirm must each carry exactly one wrapper header
#      "... pinned-bundle=<64 hex> wrapper-packet=<64 hex> key=..." (positional; the token wrapper-packet= exactly once in the
#      input), each equal to RPK. Production also REQUIRES --wrapper-packet <the owner's P_VERIFY of the reviewed pin table>, equal
#      to RPK (rehearsal: checked when given). Else failed=wrapper. The GO line carries wrapper-packet=<RPK>. Residual: the value is
#      self-attested by the wrapper; it binds a stale or substituted export, not a forged transcript.
# r13 (29 Nov 2026, Astra F-02 LOW; OPEN pending Astra's re-review): (j) took the digest from any packet-bearing header of any mode
# and transport, and reread the files, so a mixed saved record (a stale-packet header of the right mode and transport, plus a
# reviewed-packet header of another) could pass (j). (j) now uses the inputs (c), (d) and (h) already read, never a second read,
# and requires each input to hold exactly ONE wrapper header line, with the expected mode (version, version, g0|a2), exactly
# transport=<this evaluation's> and wrapper-packet=<64 hex> all on that same line; the whole-input token count stays 1.
# Final line: GATE ACCEPT [REHEARSAL ]<RELEASE-G0|NG-PRE> GO|NO-GO ...   Exit: 0 GO, 1 NO-GO, 2 usage.
set -uo pipefail; export LC_ALL=C
# r11: git reads only this checker's own clone, as committed: no redirected repository, object store, replacement objects or
# environment-injected configuration
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES GIT_NAMESPACE GIT_COMMON_DIR \
  GIT_CONFIG_PARAMETERS GIT_CONFIG_COUNT GIT_REPLACE_REF_BASE; export GIT_NO_REPLACE_OBJECTS=1
usage() { echo "usage: afldb-gate-accept.sh --gate release-g0|ng-pre --owner-checks F --reverify F --version F --verdict F --verdict-exit N --confirm F --wrapper-packet <P_VERIFY> [--pin-rev <rev>] [--rehearsal [--now <YYYY-MM-DDTHH:MM:SSZ>] [--authority-remote <url> [--authority-ref <ref>] [--authority-record <ref>]]]"; [ -n "${1:-}" ] && echo "refused: $1"; exit 2; }
OC= RV= VS= VD= CF= VX= GATE= TR=production NOWARG= PINREV= PFULL= WPARG= RPK=   # r12: WPARG (--wrapper-packet), RPK (j)
PINPATH=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT
R7VPATH=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify   # (g) the wrapper packet that V7 exports
# r11 (i): the production authority. These constants are the only production authority; no flag or variable replaces them for GO.
AUTH_REMOTE=https://github.com/stuv1983/afldb.git AUTH_REF=refs/heads/main AUTH_RECORD=refs/tags/afldb-gate-reviewed
AREM= AREMSET= AREFARG= ARECARG= AFLAGS= OHCARG= OHCT=   # OHCARG: C8 r5 PROPOSAL, see --owner-held-copy
while [ $# -gt 0 ]; do case $1 in
  --owner-checks) OC=${2:-}; shift 2 || usage;;  --reverify) RV=${2:-}; shift 2 || usage;;
  --version) VS=${2:-}; shift 2 || usage;;       --verdict) VD=${2:-}; shift 2 || usage;;
  --verdict-exit) VX=${2:-}; shift 2 || usage;;  --gate) GATE=${2:-}; shift 2 || usage;;
  --confirm) CF=${2:-}; shift 2 || usage;;
  --pin-rev) PINREV=${2:-}; shift 2 || usage; [[ $PINREV =~ ^[0-9a-f]{7,40}$ ]] || usage "--pin-rev must be a commit id (hex)";;
  --wrapper-packet) WPARG=${2:-}; shift 2 || usage; [[ $WPARG =~ ^[0-9a-f]{64}$ ]] || usage "--wrapper-packet must be the 64-hex P_VERIFY of the reviewed pin table";;   # r12
  --owner-held-copy) OHCARG=${2:-}; shift 2 || usage; [[ $OHCARG =~ ^[0-9a-f]{64}$ ]] || usage "--owner-held-copy must be the 64-hex sha256 of the committed policy file";;
  --now) NOWARG=${2:-}; shift 2 || usage;;
  --authority-remote) AREM=${2:-}; AREMSET=1; AFLAGS+=" $1"; shift 2 || usage;;
  --authority-ref) AREFARG=${2:-}; AFLAGS+=" $1"; shift 2 || usage; [ -n "$AREFARG" ] || usage "--authority-ref needs a ref name";;
  --authority-record) ARECARG=${2:-}; AFLAGS+=" $1"; shift 2 || usage; [ -n "$ARECARG" ] || usage "--authority-record needs a ref name";;
  --rehearsal) TR=rehearsal; shift;;             *) usage;; esac; done
case $GATE in release-g0) G=RELEASE-G0; VMODE=g0; VV=G0;; ng-pre) G=NG-PRE; VMODE=a2; VV=A2;; *) usage;; esac
[ -z "$OHCARG" ] || [ "$GATE" = release-g0 ] || usage "--owner-held-copy is for release-g0 only"
[ -z "$OHCARG" ] || PINPATH=${PINPATH%/*}/OWNER-HELD-COPY
OHCL="endpoint=owner-held-copy independent-storage=yes independent-administration=no"
[ -z "$OHCARG" ] || OHCT=" $OHCL owner-held-copy=$OHCARG"   # on GO and NO-GO alike
# (i) mode: production (the constants), stub (production with the test hook set: never GO), rehearsal (--authority-remote), off
URLRE='^(https|file)://[A-Za-z0-9._~/:@%+=-]+$'; REFRE='^refs/[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)+$'
if [ "$TR" = production ]; then
  [ -z "$AFLAGS" ] || usage "${AFLAGS# }: rehearsal-only; production acceptance always uses the authority $AUTH_REMOTE $AUTH_REF $AUTH_RECORD"
  AMODE=production; AREM=$AUTH_REMOTE; AREF=$AUTH_REF; AREC=$AUTH_RECORD
  if [ -n "${AFLDB_ACCEPT_AUTHORITY_STUB+x}" ]; then AMODE=stub; AREM=$AFLDB_ACCEPT_AUTHORITY_STUB; fi
elif [ -n "$AREMSET" ]; then
  [[ $AREM =~ $URLRE ]] || usage "--authority-remote must be a file:// or https:// URL of the characters [A-Za-z0-9._~/:@%+=-]"
  AREF=${AREFARG:-$AUTH_REF}; AREC=${ARECARG:-$AUTH_RECORD}
  for r in "$AREF" "$AREC"; do { [[ $r =~ $REFRE ]] && [[ $r != *..* ]]; } || usage "--authority-ref/--authority-record must be a full ref name refs/<...>"; done
  [ "$AREF" != "$AREC" ] || usage "--authority-ref and --authority-record must name different refs"
  AMODE=rehearsal
else
  [ -z "$AFLAGS" ] || usage "--authority-ref and --authority-record need --authority-remote"
  AMODE=off
fi
[ -n "$CF" ] || usage "--confirm <a version call made after the gate call, immediately before this check> is required (r10: a saved set cannot show an access change made after it)"
for f in "$OC" "$RV" "$VS" "$VD" "$CF"; do [ -n "$f" ] && [ -f "$f" ] && [ -r "$f" ] || usage; done
[[ $VX =~ ^[0-9]{1,3}$ ]] || usage
TS='[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z'
if [ -n "$NOWARG" ]; then
  [ "$TR" = rehearsal ] || usage "--now is a test clock, accepted only with --rehearsal; a production evaluation uses this workstation's clock"
  [[ $NOWARG =~ ^$TS$ ]] || usage "--now must be YYYY-MM-DDTHH:MM:SSZ"
  NOW=$NOWARG; CLOCK=test
else NOW=$(date -u +%FT%TZ); CLOCK=workstation; fi
PFX="GATE ACCEPT"; [ "$TR" = rehearsal ] && PFX="GATE ACCEPT REHEARSAL"
# the r9 wrapper names the QUALIFIED off-host endpoint and its qualification: pinned in production, FIXTURE in a rehearsal
QK=pinned; [ "$TR" = rehearsal ] && QK=FIXTURE; OH=; OQ=
if [ -n "$OHCARG" ]; then QK=owner-held-copy; [ "$TR" = rehearsal ] && QK=FIXTURE-$QK; fi
MAXEV=10800    # (e) the verdict is at most 3 h after each of (a) and (b): 4.4-4.6 immediately before the gate call
MAXCHK=3600    # (e) this check runs at most 1 h after the verdict, by this workstation's clock
SKEW=300       # (e) a verdict more than 5 min ahead of this workstation's clock is refused
MAXCF=600      # (h) the confirm call is at most 10 min before this check
BID='^BOOT-ID ([0-9a-f]{32})$'
AER='^ACCESS-EPOCH ([0-9a-f]{32})$'
aepoch() { local l2; l2=$(sed -n 2p <<< "$1"); [ "$(cnt '^ACCESS-EPOCH ' "$1")" = 1 ] && [[ $l2 =~ $AER ]] && echo "${BASH_REMATCH[1]}"; return 0; }
A_AE= B_AE= C_AE= D_AE= E_AE= E_EPO=
san() { printf '%s' "$*" | tr -c '\40-\176' '?' | tr '"' "'" | cut -c1-200; }
FAILED=(); WHY=
bad() { echo "ACCEPT $1 FAIL $(san "$2")"; FAILED+=("$1"); [ -n "$WHY" ] || WHY="$1: $(san "$2")"; }
good() { echo "ACCEPT $1 PASS $(san "$2")"; }
failed() { local p; for p in "${FAILED[@]}"; do [ "$p" = "$1" ] && return 0; done; return 1; }
rd() { sed 's/\r$//' -- "$1"; }                       # a saved Windows transcript may carry CRLF line ends
cnt() { grep -cE -- "$1" <<< "$2"; }                  # number of lines matching the anchored ERE $1
lastline() { sed '/^[[:space:]]*$/d' <<< "$1" | tail -n 1; }
lno() { grep -nE -- "$1" <<< "$2" | head -n 1 | cut -d: -f1; }
fixture() { [ "$(cnt '^\[FIXTURE r9\]' "$1")" != 0 ]; }   # a committed test fixture is never evidence
secs() { date -u -d "$1" +%s; }
echo "== afldb-gate-accept $(date -u +%FT%TZ) gate=$GATE transport=$TR (read-only; inputs by sha256)"
for f in "$OC" "$RV" "$VS" "$VD" "$CF"; do echo "   $(sha256sum < "$f" | cut -c1-64)  $f"; done
[ "$TR" = rehearsal ] && echo "REHEARSAL: these inputs are rehearsal transcripts; whatever the result, it authorises no release and no reboot"
[ "$CLOCK" = test ] && echo "TEST CLOCK: --now $NOW stands in for this workstation's clock (rehearsal only)"
FXMSG="is a committed test fixture (a line begins '[FIXTURE r9]'); fixtures are never evidence"

# (a) owner checks after Phase 4 ----------------------------------------------------------------------------------------
A=$(rd "$OC"); A_TS=; A_BOOT=
HRE="^== afldb-owner-checks \(R6 r8\) ($TS) host=afldb-prod as uid=0$"
if fixture "$A"; then bad owner-checks "the input $FXMSG"
elif [ "$(cnt "$HRE" "$A")" != 1 ]; then bad owner-checks "need exactly one header '== afldb-owner-checks (R6 r8) <ts> host=afldb-prod as uid=0', found $(cnt "$HRE" "$A")"
else
  A_TS=$(grep -E "$HRE" <<< "$A" | sed -E "s/$HRE/\1/")
  NB=$(grep -E '^CHECK ' <<< "$A" | grep -vE '^CHECK [A-Za-z0-9]+ PASS( |$)' | head -n 1)
  MISS=; for id in A1 A0 A2 A3 B1 B2 B3 B4 B5 B6 C1 C2 C2b C3 C4 C5 C6 C7 C8 C9 D0 D1 D2 D3 D4 D5 E0 E1 E2 E3 F1 F2 F3 F4 F5 F6; do
    [ "$(cnt "^CHECK $id PASS( |$)" "$A")" -ge 1 ] || MISS="$MISS $id"; done
  NR=$(cnt '^OWNER CHECKS RESULT' "$A"); L=$(lastline "$A"); L1=$(head -n 1 <<< "$A")
  if [ "$NR" = 1 ] && [[ $L == "OWNER CHECKS RESULT BLOCKED"* ]]; then bad owner-checks "BLOCKED, not PASS (a Phase 3.12 output is pre-Phase-4 evidence): $L"
  elif [ "$NR" != 1 ] || [ "$L" != "OWNER CHECKS RESULT PASS" ]; then bad owner-checks "need exactly one result line, last, exactly 'OWNER CHECKS RESULT PASS'; found $NR, last line '$L'"
  elif [ -n "$NB" ]; then bad owner-checks "a CHECK line is not PASS: $NB"
  elif [ -n "$MISS" ]; then bad owner-checks "no PASS line for:$MISS"
  elif [ "$(lno '^CHECK ' "$A")" -lt "$(lno "$HRE" "$A")" ]; then bad owner-checks "a CHECK line precedes the header"
  elif ! [[ $L1 =~ $BID ]] || [ "$(cnt '^BOOT-ID ' "$A")" != 1 ]; then bad owner-checks "the first line is not the one 'BOOT-ID <32 hex>' line (4.4 is saved with the boot id first): '$L1'"
  else A_BOOT=${BASH_REMATCH[1]}; A_AE=$(aepoch "$A"); good owner-checks "post-Phase-4 PASS at $A_TS, boot $A_BOOT (B1, B2, B3 PASS; every CHECK line PASS)"; fi
fi

# (b) both installs re-verified -------------------------------------------------------------------------------------------
B=$(rd "$RV"); B_TS=; B_T0=; B_BUNDLE=; B_BOOT=
H1="^== verify-backup-install ($TS) as uid=0\(root\) "; H2="^== verify-backup-install --as-arm ($TS) as uid=0\(root\) "
H3="^== verify-verify-install ($TS) host=afldb-prod role=prod as root$"
R1='^BACKUP INSTALL RESULT PASS$'; R2='^BACKUP INSTALL RESULT PASS \(as arm via setpriv, no login: [^()]*(\([^()]*\)[^()]*)*\)$'
R3='^VERIFY-INSTALL RESULT PASS$'
n=$(cnt '^BACKUP INSTALL RESULT ' "$B"); m=$(cnt '^VERIFY-INSTALL RESULT ' "$B")
if fixture "$B"; then bad reverify "the input $FXMSG"
elif [ "$(cnt "$H1" "$B")" != 1 ] || [ "$(cnt "$H2" "$B")" != 1 ] || [ "$(cnt "$H3" "$B")" != 1 ]; then
  bad reverify "need each header once: root $(cnt "$H1" "$B"), --as-arm $(cnt "$H2" "$B"), verify-verify-install --role prod $(cnt "$H3" "$B")"
elif [ "$n" != 2 ] || [ "$m" != 1 ] || [ "$(cnt "$R1" "$B")" != 1 ] || [ "$(cnt "$R2" "$B")" != 1 ] || [ "$(cnt "$R3" "$B")" != 1 ]; then
  bad reverify "need exactly: 'BACKUP INSTALL RESULT PASS', 'BACKUP INSTALL RESULT PASS (as arm via setpriv, ...)', 'VERIFY-INSTALL RESULT PASS'; found $n backup and $m verify result lines"
else
  l1=$(lno "$H1" "$B"); l2=$(lno "$R1" "$B"); l3=$(lno "$H2" "$B"); l4=$(lno "$R2" "$B"); l5=$(lno "$H3" "$B"); l6=$(lno "$R3" "$B")
  t1=$(grep -E "$H1" <<< "$B" | sed -E "s/$H1.*/\1/"); t2=$(grep -E "$H2" <<< "$B" | sed -E "s/$H2.*/\1/"); t3=$(grep -E "$H3" <<< "$B" | sed -E "s/$H3/\1/")
  ARMID=$(grep -E "$R2" <<< "$B"); B_TS=$t3; B_T0=$t1    # the order of (c) is judged against these times even when (b) fails
  B_BUNDLE=$(grep -E '^PASS bundle: [0-9]+ files match SHA256SUMS; bundle digest [0-9a-f]{64}$' <<< "$B" | sed -E 's/.* //')
  L1=$(head -n 1 <<< "$B")
  if ! { [ "$l1" -lt "$l2" ] && [ "$l2" -lt "$l3" ] && [ "$l3" -lt "$l4" ] && [ "$l4" -lt "$l5" ] && [ "$l5" -lt "$l6" ]; }; then
    bad reverify "out of order: root check, then --as-arm, then verify-verify-install, each header before its result"
  elif [[ $t2 < $t1 || $t3 < $t2 ]]; then bad reverify "header times out of order: $t1, $t2, $t3"
  elif [[ $ARMID == *"(sudo)"* || $ARMID == *"(admin)"* || $ARMID == *"(wheel)"* ]]; then
    bad reverify "the --as-arm process still carries an admin group, so this was saved before Phase 4: $ARMID"
  elif [ "$(wc -w <<< "$B_BUNDLE")" != 1 ]; then bad reverify "need exactly one 'PASS bundle: ... bundle digest <sha256>' line"
  elif ! [[ $L1 =~ $BID ]] || [ "$(cnt '^BOOT-ID ' "$B")" != 1 ]; then bad reverify "the first line is not the one 'BOOT-ID <32 hex>' line (4.5 is saved with the boot id first): '$L1'"
  else B_BOOT=${BASH_REMATCH[1]}; B_AE=$(aepoch "$B"); good reverify "root $t1, --as-arm $t2 (arm has no admin group), verify-install $t3, bundle $B_BUNDLE, boot $B_BOOT"; fi
fi

# common to (c) and (d): one wrapper header of the expected mode and EXACTLY the expected transport token ------------------
whdr() { # name text mode
  local re="^== afldb-verify-call ($TS) mode=$3 transport=([^ ]*)( |$)" t
  if fixture "$2"; then bad "$1" "the input $FXMSG"; return 1; fi
  [ "$(cnt "$re" "$2")" = 1 ] || { bad "$1" "need exactly one wrapper header '== afldb-verify-call <ts> mode=$3', found $(cnt "$re" "$2")"; return 1; }
  t=$(grep -E "$re" <<< "$2" | sed -E "s/$re.*/\2/")
  [ "$t" = "$TR" ] || { bad "$1" "transport=$t, but this evaluation is $TR (only the exact token transport=production is production; a rehearsal is evaluated only with --rehearsal and never accepted for a real gate)"; return 1; }
}

# (c) version check after (a) and (b) ---------------------------------------------------------------------------------------
C=$(rd "$VS"); C_AT=; C_BOOT=
PRE=; failed owner-checks && PRE="owner-checks"; failed reverify && PRE="${PRE:+$PRE,}reverify"
[ -n "$PRE" ] && PRE="[after FAILED $PRE] "
badc() { bad version "$PRE$1"; }
if whdr version "$C" version; then
  PL="^OWNER VERDICT VERSION (PASS|STOP) transport=[^ ]* host=afldb-prod( |$)"
  PP="^OWNER VERDICT VERSION PASS transport=$TR host=afldb-prod role=prod nonce=([0-9a-f]{32})( |$)"
  OL=$(grep -E '^OWNER VERDICT VERSION ' <<< "$C" | grep -vE "$PL")
  ORE="^OWNER VERDICT VERSION PASS transport=$TR host=([A-Za-z0-9.-]+) role=offhost nonce=[0-9a-f]{32} qualification=$QK qual-sha256=([0-9a-f]{64})( |$)"
  [ -z "$OHCARG" ] || ORE="^OWNER VERDICT VERSION PASS transport=$TR host=(none) role=owner-held-copy $OHCL qualification=$QK qual-sha256=([0-9a-f]{64})( |$)"
  [ "$(wc -l <<< "$OL")" = 1 ] && [[ $OL =~ $ORE ]] && { OH=${BASH_REMATCH[1]}; OQ=${BASH_REMATCH[2]}; }
  if [ "$(cnt '^OWNER VERDICT ' "$C")" != "$(cnt '^OWNER VERDICT VERSION ' "$C")" ]; then badc "a non-VERSION verdict line is present"
  elif [ "$(cnt "$PL" "$C")" != 1 ] || [ "$(cnt "$PP" "$C")" != 1 ]; then badc "need exactly one production line 'OWNER VERDICT VERSION PASS transport=$TR host=afldb-prod role=prod nonce=...'; production lines: $(grep -E "$PL" <<< "$C" | head -n 1)"
  else
    N=$(grep -E "$PP" <<< "$C" | sed -E "s/$PP.*/\1/")
    RR="^AFLDB-VERIFY RESULT VERSION PASS nonce=$N host=afldb-prod boot=([0-9a-f]{32}) bundle=([0-9a-f]{64}) at=($TS) exit=0 role=prod( access-epoch=([^ ]+))?$"
    if [ "$(cnt "$RR" "$C")" != 1 ]; then badc "no authenticated 'AFLDB-VERIFY RESULT VERSION PASS nonce=$N host=afldb-prod ...' line"
    else
      RL=$(grep -E "$RR" <<< "$C"); [[ $RL =~ $RR ]]; C_BOOT=${BASH_REMATCH[1]}; CB=${BASH_REMATCH[2]}; C_AT=${BASH_REMATCH[3]}; C_AE=${BASH_REMATCH[5]:-}
      if [ -z "$A_TS" ] || [ -z "$B_TS" ]; then badc "cannot be ordered after (a) and (b), which did not pass"
      elif ! [[ $C_AT > $A_TS && $C_AT > $B_TS ]]; then badc "made at $C_AT, not after the owner checks ($A_TS) and the re-verification ($B_TS): a Phase 3 version check is an installation diagnostic"
      elif [ "$CB" != "$B_BUNDLE" ]; then badc "bundle $CB is not the re-verified bundle $B_BUNDLE"
      elif [ -n "$A_BOOT" ] && [ "$C_BOOT" != "$A_BOOT" ]; then badc "production boot $C_BOOT is not the BOOT-ID $A_BOOT of the owner checks (a): (a) is not from this production boot"
      elif [ -n "$B_BOOT" ] && [ "$C_BOOT" != "$B_BOOT" ]; then badc "production boot $C_BOOT is not the BOOT-ID $B_BOOT of the re-verification (b): (b) is not from this production boot"
      elif [ "$GATE" = release-g0 ] && [ -z "$OH" ]; then
        badc "release-g0 needs exactly one off-host 'OWNER VERDICT VERSION PASS ... role=offhost ... qualification=$QK qual-sha256=...'; off-host: ${OL:-none}"
      elif [ -n "$PRE" ]; then badc "its own lines pass (nonce=$N at=$C_AT boot=$C_BOOT), but it is not accepted: (a) or (b) failed"
      else
        [ "$GATE" = ng-pre ] && echo "INFO version off-host line (not an NG-PRE criterion): ${OL:-none}"
        good version "production VERSION PASS nonce=$N at=$C_AT boot=$C_BOOT, after (a) and (b), same boot as both$([ "$GATE" = release-g0 ] && echo "; $([ -n "$OHCARG" ] && echo "owner-held-copy policy, no endpoint asked" || echo "off-host VERSION PASS from $OH"), qual-sha256 $OQ")"
      fi
    fi
  fi
fi

# (d) the gate verdict after (c) ----------------------------------------------------------------------------------------------
D=$(rd "$VD"); D_AT=
if whdr verdict "$D" "$VMODE"; then
  L=$(lastline "$D")
  if [ "$GATE" = release-g0 ]; then RE="^OWNER VERDICT G0 PASS transport=$TR ssh=[^ ]+ .* g0a-nonce=([0-9a-f]{32}) g0a-at=($TS) g0a-boot=([0-9a-f]{32})( |$)"; RK=G0
  else RE="^OWNER VERDICT A2 PASS transport=$TR ssh=[^ ]+ .* nonce=([0-9a-f]{32}) at=($TS) boot=([0-9a-f]{32}) exit=0( |$)"; RK=A2; fi
  if [ "$(cnt '^OWNER VERDICT ' "$D")" != 1 ]; then bad verdict "need exactly one line that begins 'OWNER VERDICT', found $(cnt '^OWNER VERDICT ' "$D")"
  elif ! [[ $L =~ $RE ]]; then
    [[ $L == "OWNER VERDICT A2 STOP"* && $L == *"backup-origin=attributed"* ]] && L="(an A2 STOP; backup-origin=attributed does not satisfy NG-PRE) $L"
    bad verdict "the last line is not 'OWNER VERDICT $VV PASS transport=$TR ...': $L"
  elif [ "$VX" != 0 ]; then bad verdict "the wrapper exited $VX, not 0"
  else
    DN=${BASH_REMATCH[1]}; D_AT=${BASH_REMATCH[2]}; DBOOT=${BASH_REMATCH[3]}
    DR="^AFLDB-VERIFY RESULT $RK PASS nonce=$DN host=afldb-prod boot=$DBOOT bundle=([0-9a-f]{64}) at=$D_AT exit=0( |$)"
    if [ "$(cnt "$DR" "$D")" != 1 ]; then bad verdict "no authenticated 'AFLDB-VERIFY RESULT $RK PASS nonce=$DN host=afldb-prod boot=$DBOOT ... at=$D_AT exit=0' line"
    elif [ -z "$C_AT" ]; then bad verdict "cannot be ordered after (c), which did not pass"
    elif ! [[ $D_AT > $C_AT ]]; then bad verdict "made at $D_AT, not after the version check ($C_AT)"
    elif [ "$DBOOT" != "$C_BOOT" ]; then bad verdict "boot $DBOOT is not the version check's production boot $C_BOOT"
    elif DB=$(grep -E "$DR" <<< "$D" | sed -E "s/^.* bundle=([0-9a-f]{64}) .*$/\1/"); [ "$DB" != "$B_BUNDLE" ]; then bad verdict "bundle $DB is not the re-verified bundle ${B_BUNDLE:-none}"
    elif [ "$GATE" = release-g0 ] && ! [[ -n $OH && $L == *" offhost=$OH "* && $L == *" qualification=$QK qual-sha256=$OQ" ]]; then
      bad verdict "the G0 PASS does not name the off-host endpoint and qualification the version check passed (offhost=${OH:-none} qualification=$QK qual-sha256=${OQ:-none})"
    elif [ -n "$OHCARG" ] && ! { DSHA=$(grep -E "$DR" <<< "$D" | sed -nE 's/^.* sha256=([0-9a-f]{64})( .*)?$/\1/p'); [[ $DSHA =~ ^[0-9a-f]{64}$ ]] \
        && [[ $L == *" sha256=$DSHA "* && $L == *" copy-sha256=$DSHA "* && $L == *" $OHCL qualification=$QK "* ]]; }; then
      bad verdict "the copy's hash is not the sha256 of production's authenticated G0 answer (${DSHA:-none}), or the class label is missing"
    else D_AE=$(grep -E "$DR" <<< "$D" | sed -nE 's/^.* access-epoch=([^ ]*)$/\1/p')
      good verdict "OWNER VERDICT $VV PASS at=$D_AT boot=$DBOOT, exit 0, after the version check"; fi
  fi
fi

# (h) confirm: a version call AFTER the gate verdict, immediately before this check (r10 round 2) ---------------------------------
E=$(rd "$CF"); E_AT=
if [ -n "$D_AT" ] && ! failed verdict; then
  if whdr confirm "$E" version; then
    PP="^OWNER VERDICT VERSION PASS transport=$TR host=afldb-prod role=prod nonce=([0-9a-f]{32})( |$)"
    if [ "$(cnt "$PP" "$E")" != 1 ]; then bad confirm "need exactly one 'OWNER VERDICT VERSION PASS transport=$TR host=afldb-prod role=prod nonce=...' line"
    else
      N=$(grep -E "$PP" <<< "$E" | sed -E "s/$PP.*/\1/")
      RR="^AFLDB-VERIFY RESULT VERSION PASS nonce=$N host=afldb-prod boot=([0-9a-f]{32}) bundle=([0-9a-f]{64}) at=($TS) exit=0 role=prod( access-epoch=([^ ]+))?$"
      if [ "$(cnt "$RR" "$E")" != 1 ]; then bad confirm "no authenticated 'AFLDB-VERIFY RESULT VERSION PASS nonce=$N host=afldb-prod ...' line"
      else
        RL=$(grep -E "$RR" <<< "$E"); [[ $RL =~ $RR ]]; EB=${BASH_REMATCH[1]}; EBU=${BASH_REMATCH[2]}; E_AT=${BASH_REMATCH[3]}; E_AE=${BASH_REMATCH[5]:-}
        ES=$(secs "$E_AT"); NS=$(secs "$NOW")
        if ! [[ $E_AT > $D_AT ]]; then bad confirm "made at $E_AT, not after the gate verdict ($D_AT): make the confirm version call after the gate call, immediately before this check"
        elif [ -n "$C_BOOT" ] && [ "$EB" != "$C_BOOT" ]; then bad confirm "production boot $EB is not the boot $C_BOOT of 4.6 and the verdict: production rebooted, repeat 4.4-4.6 and the gate call"
        elif [ "$EBU" != "$B_BUNDLE" ]; then bad confirm "bundle $EBU is not the re-verified bundle ${B_BUNDLE:-none}"
        elif (( NS - ES > MAXCF )); then bad confirm "made at $E_AT, more than $((MAXCF / 60)) min before this check ($NOW, $CLOCK clock): make a new confirm call and check at once"
        elif (( ES - NS > SKEW )); then bad confirm "made at $E_AT, more than $((SKEW / 60)) min ahead of the $CLOCK clock ($NOW): check this workstation's clock"
        else good confirm "production VERSION PASS nonce=$N at=$E_AT, after the verdict, same boot and bundle, $(( (NS - ES) / 60 )) min before this check"; fi
      fi
    fi
  else E_AE=; fi
else
  # the verdict did not pass, so the result is NO-GO and (h) is not judged; a well-formed confirm still reports its access epoch to
  # (f), so an access change after the saved parts is named even then
  PP="^OWNER VERDICT VERSION PASS transport=$TR host=afldb-prod role=prod nonce=([0-9a-f]{32})( |$)"
  if ! fixture "$E" && [ "$(cnt "^== afldb-verify-call ($TS) mode=version transport=$TR( |$)" "$E")" = 1 ] && [ "$(cnt "$PP" "$E")" = 1 ]; then
    N=$(grep -E "$PP" <<< "$E" | sed -E "s/$PP.*/\1/")
    RR="^AFLDB-VERIFY RESULT VERSION PASS nonce=$N host=afldb-prod boot=[0-9a-f]{32} bundle=[0-9a-f]{64} at=$TS exit=0 role=prod access-epoch=([^ ]+)$"
    [ "$(cnt "$RR" "$E")" = 1 ] && { RL=$(grep -E "$RR" <<< "$E"); [[ $RL =~ $RR ]]; E_AE=${BASH_REMATCH[1]}; E_EPO=1; }
  fi
  echo "INFO confirm: not judged (the gate verdict did not pass)${E_EPO:+; its access epoch $E_AE is compared in (f)}"
fi

# (f) access epoch (r10): one recorded access state from the saved 4.4 to the confirm call ----------------------------------
# Parts that already failed are skipped (the result is NO-GO anyway); every part that passed must carry the SAME 32-hex epoch.
# r10: the VOID instruction comes FIRST, because san() keeps 200 characters of a reason and the epoch list is long
VOIDMSG="VOID: an access change was recorded after the saved 4.4, so 4.4-4.6 and every earlier gate verdict are void, same boot and window included; repeat 4.4-4.6, the gate call and the confirm"
AEM=; AEV=; AEN=0; AEX=
for pe in "4.4 owner checks|owner-checks|$A_AE" "4.5 re-verification|reverify|$B_AE" "4.6 version RESULT|version|$C_AE" "gate verdict RESULT|verdict|$D_AE" "confirm RESULT|confirm|$E_AE"; do
  pn=${pe%%|*}; r=${pe#*|}; pk=${r%%|*}; pv=${r#*|}
  failed "$pk" && continue; [ "$pk" = confirm ] && [ -z "$E_AT" ] && [ -z "$E_EPO" ] && continue
  AEN=$((AEN + 1)); AEV="${AEV:+$AEV, }$pn ${pv:-missing}"
  if ! [[ $pv =~ ^[0-9a-f]{32}$ ]]; then AEM="${AEM:+$AEM; }$pn carries no 32-hex access epoch (${pv:-missing}; 'none' means no access change was ever recorded on this host, so this is not post-Phase-4 evidence)"
  elif [ -z "$AEX" ]; then AEX=$pv
  elif [ "$pv" != "$AEX" ]; then AEM="${AEM:+$AEM; }DIFFERS"; fi
done
if [ "$AEN" = 0 ]; then :
elif [ -n "$AEM" ]; then
  if [[ $AEM == *DIFFERS* ]]; then bad access "$VOIDMSG (access epochs differ: $AEV)"; else bad access "$AEM"; fi
elif [ "$AEN" != 5 ]; then echo "INFO access: the passing parts agree on epoch $AEX; the failed or unjudged parts are not compared"
else good access "4.4, 4.5, 4.6, the gate verdict and the confirm call all carry access epoch $AEX: no access change was recorded from 4.4 to the confirm"; fi

# (i) authority (r11): the checkout supplying this checker is the reviewed revision of the authority remote ------------------
# Both gates. A production run always uses the constant authority; the stub test hook FAILS this part whatever it verified.
GD=$(cd "$(dirname "$0")" && pwd -P); CHK= AREFC= ARECC= AUTH_OK=
if [ "$AMODE" = off ]; then
  echo "INFO authority: not checked (rehearsal without --authority-remote)"
  [ -n "${AFLDB_ACCEPT_AUTHORITY_STUB+x}" ] && echo "INFO authority: AFLDB_ACCEPT_AUTHORITY_STUB is ignored in a rehearsal"
else
  ASP=; [ "$AMODE" = stub ] && ASP="stub: "
  abad() { bad authority "$ASP$1"; }
  SN=$(basename -- "$0"); SELF=$GD/$SN
  [ "$TR" = rehearsal ] && [ -n "${AFLDB_ACCEPT_AUTHORITY_STUB+x}" ] && echo "INFO authority: AFLDB_ACCEPT_AUTHORITY_STUB is ignored in a rehearsal"
  echo "INFO authority: $AMODE remote=$(san "$AREM") ref=$AREF record=$AREC"
  if [ "$(git -C "$GD" rev-parse --is-inside-work-tree 2>/dev/null)" != true ] \
    || ! CHK=$(git -C "$GD" rev-parse --verify -q 'HEAD^{commit}' 2>/dev/null) || ! [[ $CHK =~ ^[0-9a-f]{40}$ ]]; then
    CHK=; abad "the checker being run is not in a git work tree with a commit checked out ($GD): run it from the owner's clone"
  else
    # (2) the bytes being run are the bytes committed at HEAD (no filters: byte identity, not line-ending-normalised identity)
    PFXP=$(git -C "$GD" rev-parse --show-prefix 2>/dev/null)
    HC=$(git -C "$GD" rev-parse --verify -q "HEAD:$PFXP$SN" 2>/dev/null); WC=$(git -C "$GD" hash-object --no-filters -- "$SELF" 2>/dev/null)
    HS=$(git -C "$GD" rev-parse --verify -q "HEAD:${PFXP}SHA256SUMS" 2>/dev/null); WS=$(git -C "$GD" hash-object --no-filters -- "$GD/SHA256SUMS" 2>/dev/null)
    SS=$(sha256sum < "$SELF" | cut -c1-64)
    if [ -z "$HC" ] || [ "$HC" != "$WC" ]; then abad "the checker being run is not the checkout's committed bytes: $SN is ${WC:-unreadable}, HEAD $CHK has ${HC:-none}"
    elif [ -z "$HS" ] || [ "$HS" != "$WS" ]; then abad "the checker being run is not the checkout's committed bytes: SHA256SUMS is ${WS:-unreadable}, HEAD $CHK has ${HS:-none}"
    elif [ "$(git -C "$GD" cat-file blob "$HS" 2>/dev/null | grep -cxF "$SS  $SN")" != 1 ]; then
      abad "the checker being run is not the checkout's committed bytes: SHA256SUMS at HEAD $CHK does not list $SN as $SS"
    elif ! [[ $AREM =~ $URLRE ]]; then abad "authority unreachable: the remote is not a file:// or https:// URL: $AREM"
    else
      # (3) read the ref and the record from the remote; nothing may rewrite the URL or switch off TLS verification
      IO=$(git -C "$GD" config --get-regexp '^url\..*\.insteadof$' 2>/dev/null | while read -r k v; do [ -n "$v" ] && [[ $AREM == "$v"* ]] && echo "$k"; done | head -n 1)
      SV=; if [[ $AREM == https://* ]]; then
        for ev in GIT_SSL_NO_VERIFY GIT_SSL_CAINFO GIT_SSL_CAPATH; do   # set at all, even empty, is refused
          [ -z "$SV" ] && [ -n "${!ev+set}" ] && SV="$ev (set in the environment)"; done
        [ -n "$SV" ] || SV=$(git -C "$GD" config --get-regexp '^http\..*sslverify$' 2>/dev/null | while read -r k v; do case ${v,,} in false|no|off|0) echo "$k=$v";; esac; done | head -n 1)
      fi
      if [ -n "$IO" ]; then abad "authority unreachable: git configuration $IO rewrites the authority remote"
      elif [ -n "$SV" ]; then abad "authority unreachable: $SV would change TLS verification of the authority remote"
      else
        RS=$(GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never GIT_ALLOW_PROTOCOL=${AREM%%://*} timeout 60 \
          git -C "$GD" ls-remote -- "$AREM" "$AREF" "$AREC" "$AREC^{}" 2>&1); RC=$?
        if [ "$RC" = 124 ]; then abad "authority unreachable: git ls-remote timed out after 60 s"
        elif [ "$RC" != 0 ]; then abad "authority unreachable: git ls-remote exited $RC: $(grep -vE $'^[0-9a-f]{40}\t' <<< "$RS" | grep -v '^[[:space:]]*$' | head -n 1)"
        else
          # exact ref names only (ls-remote patterns match by tail); an annotated record is peeled (^{}), a lightweight one is direct
          lr() { awk -F '\t' -v r="$1" '$2 == r { n++; s = $1 } END { if (n == 0) print "absent"; else if (n > 1) print "ambiguous"; else if (length(s) == 40 && s !~ /[^0-9a-f]/) print s; else print "malformed" }' <<< "$RS"; }
          pk() { case $1 in absent|ambiguous|malformed) echo "$1";; *) if [ "$2" = absent ]; then echo "$1"; else echo "$2"; fi;; esac; }
          AREFC=$(pk "$(lr "$AREF")" "$(lr "$AREF^{}")"); ARECC=$(pk "$(lr "$AREC")" "$(lr "$AREC^{}")")
          if ! [[ $AREFC =~ ^[0-9a-f]{40}$ ]]; then abad "the authoritative ref $AREF is $AREFC on the authority remote"; AREFC=
          elif ! [[ $ARECC =~ ^[0-9a-f]{40}$ ]]; then abad "the review record $AREC is $ARECC on the authority remote: no reviewed revision"; ARECC=
          elif [ "$AREFC" != "$ARECC" ]; then abad "unreviewed tip: $AREF is at $AREFC, but the review record $AREC is at $ARECC"
          elif [ "$CHK" != "$ARECC" ]; then abad "stale checkout: checker HEAD $CHK is not the reviewed $ARECC ($AREC); update the clone"
          elif [ "$AMODE" = stub ]; then AUTH_OK=1
            echo "INFO authority (test hook) verified checker-rev=$CHK ref=$AREF@$AREFC record=$AREC@$ARECC remote=$(san "$AREM")"
            abad "AFLDB_ACCEPT_AUTHORITY_STUB is set (a test hook): a stub authority never gives GO, whatever it verified"
          else AUTH_OK=1; echo "ACCEPT authority PASS checker-rev=$CHK ref=$AREF@$AREFC record=$AREC@$ARECC remote=$AREM"; fi
        fi
      fi
    fi
  fi
fi

# (g) release-g0: the pin of the reviewed revision (r10, Astra case 2) ------------------------------------------------------
vtree() { local t; t=$(git -C "$GD" rev-parse --verify -q "$1:$R7VPATH" 2>/dev/null) && [ "$(git -C "$GD" cat-file -t "$t" 2>/dev/null)" = tree ] && echo "$t"; return 0; }
if [ "$GATE" = release-g0 ]; then
  GD=$(cd "$(dirname "$0")" && pwd -P); PFMT=afldb-offhost-qualification-v1; [ "$TR" = rehearsal ] && PFMT=afldb-offhost-qualification-fixture-v1
  if [ -n "$OHCARG" ]; then PFMT=afldb-owner-held-copy-v1; [ "$TR" = rehearsal ] && PFMT=afldb-owner-held-copy-fixture-v1; fi
  if [ -z "$PINREV" ]; then
    if [ "$TR" = production ]; then bad pin "release-g0 needs --pin-rev <the reviewed commit that adds the qualification pin, whose git archive export ran 4.6 and the G0 call>"
    else echo "INFO pin: --pin-rev not given (rehearsal; the pin is then bound by the wrapper's qual-sha256 only)"; fi
  elif ! PFULL=$(git -C "$GD" rev-parse --verify -q "$PINREV^{commit}" 2>/dev/null); then bad pin "--pin-rev $PINREV is not a commit in this checker's clone ($GD)"
  elif ! git -C "$GD" cat-file -e "$PFULL:$PINPATH" 2>/dev/null; then bad pin "revision $PFULL has no $PINPATH: an export of it has no qualified off-host endpoint (an old export stays blocked)"
  else
    PSHA=$(git -C "$GD" cat-file blob "$PFULL:$PINPATH" | sha256sum | cut -c1-64)
    PF=$(git -C "$GD" cat-file blob "$PFULL:$PINPATH" | sed -n 's/^format=//p' | head -n 1)
    PS=$(git -C "$GD" cat-file blob "$PFULL:$PINPATH" | sed -n 's/^sitting=//p' | head -n 1); VDT=$(lastline "$D" | sed -nE 's/^OWNER VERDICT G0 PASS .* date=([0-9-]{10}) .*$/\1/p')
    if [ -n "$OHCARG" ] && [ "$PSHA" != "$OHCARG" ]; then bad pin "--owner-held-copy $OHCARG is not the policy committed at $PFULL ($PSHA)"
    elif [ -n "$OHCARG" ] && ! { [ -n "$PS" ] && [ -n "$VDT" ] && { [ "$VDT" = "$PS" ] || [ "$VDT" = "$(date -u -d "$PS +1 day" +%F 2> /dev/null)" ]; }; }; then bad pin "the policy covers the sitting ${PS:-none} and the next day only; the G0 PASS is for ${VDT:-no date}"
    elif [ -n "$OHCARG" ] && [ "$(git -C "$GD" cat-file blob "$PFULL:$PINPATH" | grep "^record-file=")" != "record-file=records/ohc-sitting-$PS.txt" ]; then bad pin "the policy does not name the owner's statement for its sitting (records/ohc-sitting-$PS.txt)"
    elif [ -n "$OHCARG" ] && git -C "$GD" cat-file -e "HEAD:${PINPATH%/*}/QUALIFIED-ENDPOINT" 2>/dev/null; then bad pin "a qualified endpoint is also committed: this class ends when one exists"
    elif [ "$PF" != "$PFMT" ]; then bad pin "the pin at $PFULL has format=${PF:-none}; a $TR evaluation needs format=$PFMT (a fixture never satisfies production acceptance)"
    elif [ -z "$OQ" ]; then bad pin "the pin at $PFULL hashes to $PSHA, but the version check named no qualified off-host endpoint to bind it to"
    elif [ "$PSHA" != "$OQ" ]; then bad pin "the pin committed at $PFULL hashes to $PSHA, but 4.6 and the G0 call ran with qual-sha256=$OQ: the export that ran them is not that reviewed revision (or its pin was edited)"
    elif [ -n "$AUTH_OK" ] && ! git -C "$GD" merge-base --is-ancestor "$PFULL" "$ARECC" 2>/dev/null; then
      bad pin "--pin-rev $PFULL is not the reviewed commit $ARECC or an ancestor of it: the export did not come from the reviewed history"
    elif ! HSHA=$(git -C "$GD" cat-file blob "HEAD:$PINPATH" 2>/dev/null | sha256sum | cut -c1-64) || ! git -C "$GD" cat-file -e "HEAD:$PINPATH" 2>/dev/null; then
      bad pin "this clone's HEAD has no $PINPATH: the pin committed at $PFULL was revoked or is not on the reviewed head; check out the current reviewed head"
    elif [ "$HSHA" != "$PSHA" ]; then bad pin "the pin at $PFULL ($PSHA) differs from the pin at this clone's HEAD ($HSHA): it was superseded or revoked"
    elif VT1=$(vtree "$PFULL"); VT2=$(vtree HEAD)
      echo "INFO pin: wrapper packet \$R7/verify tree at --pin-rev $PFULL ${VT1:-absent}, at HEAD $(git -C "$GD" rev-parse -q --verify HEAD) ${VT2:-absent}"
      [ -z "$VT1" ] || [ -z "$VT2" ] || [ "$VT1" != "$VT2" ]; then
      bad pin "the wrapper packet \$R7/verify at --pin-rev $PFULL (tree $(cut -c1-12 <<< "${VT1:-absent}")) is not the reviewed one at HEAD (tree $(cut -c1-12 <<< "${VT2:-absent}")): export V7 again from the reviewed commit"
    else good pin "the pin committed at $PFULL (format=$PF) hashes to $PSHA = the qual-sha256 of 4.6 and the G0 PASS"; fi
  fi
fi

# (j) wrapper packet (r12, F1): 4.6, the gate verdict and the confirm ran the reviewed workstation wrapper packet, for BOTH gates --
GD=$(cd "$(dirname "$0")" && pwd -P)
wpk() { # text mode: the wrapper-packet value of the input's ONE wrapper header, read from that same line, which must also carry
  # mode=<mode> and exactly transport=$TR (positional, as whdr judges them); the token wrapper-packet= occurs once in the input (r13)
  local re="^== afldb-verify-call $TS mode=$2 transport=$TR pinned-bundle=[0-9a-f]{64} wrapper-packet=([0-9a-f]{64}) key="
  [ "$(cnt '^== afldb-verify-call ' "$1")" = 1 ] && [ "$(cnt "$re" "$1")" = 1 ] && [ "$(grep -o 'wrapper-packet=' <<< "$1" | wc -l)" = 1 ] \
    && grep -E "$re" <<< "$1" | sed -E "s/$re.*/\1/"; return 0; }
# Every ACCEPT line is cut to 200 characters (san), so the FAIL lines carry 12-hex prefixes and the INFO line the full values.
c12() { if [ -n "$1" ]; then printf '%s' "${1:0:12}"; else printf none; fi; }
if ! git -C "$GD" cat-file -e "HEAD:$R7VPATH/SHA256SUMS" 2>/dev/null; then
  bad wrapper "this clone's HEAD has no \$R7/verify/SHA256SUMS: no reviewed wrapper packet to bind 4.6, the gate call and the confirm to (check out the reviewed commit)"
else
  RPK=$(git -C "$GD" cat-file blob "HEAD:$R7VPATH/SHA256SUMS" | sha256sum | cut -c1-64)
  WV=$(wpk "$C" version); WD=$(wpk "$D" "$VMODE"); WE=$(wpk "$E" version)   # r13: the texts (c), (d), (h) parsed, never reread
  echo "INFO wrapper: reviewed packet at HEAD $RPK; 4.6 ${WV:-none}; gate call ${WD:-none}; confirm ${WE:-none}; --wrapper-packet ${WPARG:-none}"
  if [ "$TR" = production ] && [ -z "$WPARG" ]; then
    bad wrapper "--wrapper-packet <P_VERIFY of the reviewed pin table> is required (the reviewed packet at HEAD is $RPK)"
  elif [ -n "$WPARG" ] && [ "$WPARG" != "$RPK" ]; then
    bad wrapper "pin table and HEAD disagree: --wrapper-packet $(c12 "$WPARG"), reviewed packet at HEAD $RPK (check the pin table and the checkout)"
  elif [ -z "$WV" ] || [ -z "$WD" ] || [ -z "$WE" ]; then
    bad wrapper "need one wrapper header per input with mode, transport=$TR and wrapper-packet= on that one line (token once): 4.6 [$(c12 "$WV")], verdict [$(c12 "$WD")], confirm [$(c12 "$WE")]; pre-r12 wrappers record none"
  elif [ "$WV" != "$RPK" ] || [ "$WD" != "$RPK" ] || [ "$WE" != "$RPK" ]; then
    bad wrapper "not the reviewed packet at HEAD $(c12 "$RPK"): 4.6 ran $(c12 "$WV"), the gate call $(c12 "$WD"), the confirm $(c12 "$WE"); export V7 again from the reviewed commit, repeat 4.6, gate call, confirm"
  else good wrapper "4.6, the gate call and the confirm each ran wrapper packet $RPK = the reviewed packet at HEAD${WPARG:+ = --wrapper-packet}"; fi
fi

# (e) fresh: the verdict close to (a)/(b), and this check close to the verdict ------------------------------------------------
# EACH of (a) and (b) must be at most 3 h before the verdict, so the OLDER decides ((c) already had to follow both). A part with
# no time has already failed above and is skipped here, so the result stays NO-GO.
if [ -n "$D_AT" ]; then
  DS=$(secs "$D_AT"); NS=$(secs "$NOW"); E=; ST=
  for pe in "owner checks 4.4|$A_TS" "re-verification 4.5|$B_T0"; do pn=${pe%%|*}; pt=${pe#*|}; [ -n "$pt" ] || continue
    { [ -z "$E" ] || [[ $pt < $E ]]; } && E=$pt
    (( DS - $(secs "$pt") > MAXEV )) && ST="${ST:+$ST and }$pn ($pt, $(( (DS - $(secs "$pt")) / 60 )) min before)"; done
  if [ -z "$E" ]; then bad fresh "no (a) or (b) time to measure the verdict against"
  elif [ -n "$ST" ]; then bad fresh "stale $ST: more than $((MAXEV / 3600)) h before the verdict at $D_AT; repeat 4.4-4.6 immediately before the gate call"
  elif (( NS - DS > MAXCHK )); then bad fresh "checked at $NOW ($CLOCK clock), more than $((MAXCHK / 3600)) h after the verdict at $D_AT: repeat 4.4-4.6 and the gate call"
  elif (( DS - NS > SKEW )); then bad fresh "the verdict at $D_AT is more than $((SKEW / 60)) min ahead of the $CLOCK clock ($NOW): check this workstation's clock"
  else good fresh "verdict $D_AT is $(( (DS - $(secs "$E")) / 60 )) min after the older Phase 4 evidence ($E); checked $(( (NS - DS) / 60 )) min later at $NOW ($CLOCK clock)"; fi
fi

if [ ${#FAILED[@]} = 0 ]; then
  [ -z "$OHCARG" ] || {
    echo "NO SEPARATE ADMINISTRATOR: the workstation that judged also holds the copy; no endpoint is qualified (policy $OHCARG)"; }
  echo "$PFX $G GO transport=$TR boot=$C_BOOT access-epoch=$AEX${PFULL:+ pin-rev=$PFULL}${AUTH_OK:+ checker-rev=$CHK authority-record=$ARECC} wrapper-packet=$RPK owner-checks-at=$A_TS reverify-at=$B_TS version-at=$C_AT verdict-at=$D_AT confirm-at=$E_AT checked-at=$NOW clock=$CLOCK$OHCT"; exit 0
fi
echo "$PFX $G NO-GO failed=$(IFS=,; echo "${FAILED[*]}") reason=\"$WHY\"$OHCT"; exit 1
