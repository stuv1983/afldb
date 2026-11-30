#!/usr/bin/env bash
# test-gate-accept-r13.sh (R6 r13, 29 Nov 2026; Astra F-02 LOW; OPEN pending Astra's re-review): the r12 suite below, copied and run
# against the r13 checker, whose part (j) takes the wrapper packet only from the ONE wrapper header of each input, on the same line as
# the expected mode and exactly this evaluation's transport, from the texts already read (never a second read). Evidence: ./evidence/.
#   TMPDIR=<scratch dir> bash test-gate-accept-r13.sh      (run in a clean clone: the wrapper packet must be committed at HEAD)
# What r13 changes in the r12 cases (and only that):
#  * XN, the expected (j) message of x1/x4/x5, follows the r13 wording ("need one wrapper header per input with mode, transport=...");
#  * new cases m1-m4 (Astra's mixed saved record): an input whose validated header (the expected mode and transport) carries no
#    wrapper-packet=, combined with one header of ANOTHER call that carries the reviewed packet, so the token occurs once in the
#    input. m1 the G0 verdict, m2 the A2 verdict (NG-PRE), m3 4.6 for release-g0, m4 4.6 for NG-PRE: each NO-GO failed=wrapper.
#    m1r12/m2r12 run the r12 checker (the blob at 75f65a21, copied next to the checker for its own clone) on m1/m2's inputs: GO,
#    which is the defect. m5: a stale-packet header of the right mode plus a reviewed one of another mode (token twice): NO-GO.
#  * six r12 cases whose header has the wrong mode (n17, r8) or transport (n12, n13, n30, r4) already failed version or verdict;
#    (j) now reads the packet only from a header of the expected mode and transport, so they also fail wrapper (round 1, d46f3bed).
# r12 text follows.
# test-gate-accept-r12.sh (R6 r12, 29 Nov 2026; F1, Astra OPEN 2; OPEN pending Astra's re-review): the r11 suite below, copied and
# run against the r12 checker ../../review-fixes-r9-20261128/accept/afldb-gate-accept.sh, whose part (j) WRAPPER binds 4.6, the gate
# verdict and the confirm of BOTH gates to the reviewed wrapper packet. Evidence: ./evidence/.
#   TMPDIR=<scratch dir> bash test-gate-accept-r12.sh      (run in a clean clone: the wrapper packet must be committed at HEAD)
# What r12 changes in the r11 cases (and only that):
#  * every wrapper transcript among the inputs, REAL or FIXTURE, gets the r12 header field " wrapper-packet=<WPX>" inserted right
#    after pinned-bundle=<64 hex> (the transcripts predate r12). WPX is the reviewed packet digest: the sha256 of
#    review-fixes-r7-20261128/verify/SHA256SUMS at this clone's HEAD, which this run requires to equal the working tree's bytes;
#  * GS carries the WHOLE wrapper packet (r11: the wrapper file only), so its HEAD has a SHA256SUMS for part (j) (plan review F-01);
#  * every PRODUCTION case passes --wrapper-packet <WPX> (unless NOWP is set or the case names its own), as the r12 ws-accept does;
#  * every STUBV case counts one more PASS line (the wrapper part): NPASSL 8 -> 9 (release-g0), 7 -> 8 (ng-pre);
#  * W (the superseding wrapper of w1/w1c) is a REAL r12 supersession: the wrapper changed AND the packet SHA256SUMS regenerated
#    (build-sums.sh), so W's packet digest WPW differs from WPX. Inputs made by the C5 wrapper (carrying WPX) now fail (j) when the
#    clone is at W, for release-g0 (w1, w1c) AND NG-PRE (w4); the same inputs made by W's wrapper (carrying WPW) pass (w3, w5).
#    w2 (no packet at HEAD) also fails (j);
#  * new cases x1-x10: the field missing, mismatched or duplicated in 4.6, the verdict or the confirm, for both gates;
#    --wrapper-packet missing, mismatched or malformed.
# r11 text follows.
# test-gate-accept-r11.sh (R6 r11, 29 Nov 2026): the r10 suite (76 cases) run against the r11 checker
# ../../review-fixes-r9-20261128/accept/afldb-gate-accept.sh, plus the r11 cases of part (i) AUTHORITY. Evidence: ./evidence/.
#   TMPDIR=<scratch dir> bash test-gate-accept-r11.sh
# Local only: every authority is a disposable git repository under a fresh mktemp -d, reached by a file:// URL. No production
# case can reach GitHub: each one runs with AFLDB_ACCEPT_AUTHORITY_STUB set (the checker's test hook: part authority then always
# FAILs, after printing what it verified), and every rehearsal case either names no authority or a file:// one.
# What r11 changes in the r10 cases (and only that):
#  * every PRODUCTION case runs a byte-identical copy of the checker (and of SHA256SUMS) committed in the scratch repository GS,
#    with the stub pointing at the scratch authority GB, where refs/heads/main and the annotated tag refs/tags/afldb-gate-reviewed
#    are at GS's HEAD. Its expected failed= list gains "authority" (after access, before pin: the order the checker judges).
#  * the two production GO cases of r10 (p4, g1) now expect "NO-GO failed=authority" AND that the stub verified GS's HEAD and that
#    every other part printed PASS (8 PASS lines for release-g0, 7 for ng-pre): the stub is the only thing between them and GO.
#  * GS is created before the cases (r10 created it before g1), with SHA256SUMS added and the authority published after each commit.
# New: i1-i19 (authority), u1-u7 (usage), s1-s2 (the stub). r10 header follows.
# r11 round 2 (independent review F1, F10): GS also carries the wrapper packet $R7/verify (the real afldb-verify-call.sh) from C0;
# (g) requires its tree at --pin-rev to equal its tree at HEAD (w1, w1c, w2); the TLS guard refuses GIT_SSL_NO_VERIFY set even
# empty, GIT_SSL_CAINFO and GIT_SSL_CAPATH (t1-t3).
# test-gate-accept-r10.sh (R6 r10, 28 Nov 2026): r9's test-gate-accept.sh run against the r10 checker
# ../../review-fixes-r9-20261128/accept/afldb-gate-accept.sh, with evidence under ./evidence/ (r9's evidence is kept unchanged).
# r10 changes: (1) every DERIVED fixture also gets the r10 access epoch (an "ACCESS-EPOCH <hex>" line after BOOT-ID, and
# access-epoch=<hex> on each production RESULT line; REAL inputs are unchanged), so r9's cases keep their r9 meaning; (2) every
# production release-g0 case also fails "pin" (no --pin-rev); (3) new cases e1-e9 (access epoch, Astra case 3) and g1-g8 (the pin of
# a reviewed revision, Astra case 2) in a scratch git repository holding a byte-identical copy of the checker.
# r10 round 2 (independent review F1, F2): the checker requires --confirm, a version call made after the gate verdict. case_ adds
# one to every case that names none (made at run time from fx-version-post[-prod] with its two times set to the case clock - 60 s,
# so it is after every verdict the case uses and within 10 min of the check); cases h1-h6 give their own. The pin cases now run
# with the production pin at HEAD (C1), and g10/g11 test a pin revoked or superseded at HEAD.
# r9 text follows.
# test-gate-accept.sh (R6 r9): exercises afldb-gate-accept.sh on saved outputs. Local only (Git Bash or Linux); contacts no host.
#   bash test-gate-accept.sh
# REAL inputs are cut, unchanged, from rehearsal logs of disposable containers on streamanator (28 Nov 2026):
#   procedure run t12e46305 (r8 OWNER-PROCEDURE rehearsal at 12e46305) and verify-harness run tf8a63bb3 (same pinned bundle 58fceba6...).
# REAL r9 wrapper inputs (agent A, run r9oq2, 28 Nov 2026, bundle 3ea41209...) are cut, unchanged, from ../offhost/evidence/dev/r9oq2-*.log:
#   scenario a (FIXTURE-qualified G0 PASS), j (version: both PASS under the fixture qualification, then unqualified), k (unqualified
#   G0 STOP), c (A2 STOP attributed). They cannot give GO verbatim with the t12e46305 Phase 4 outputs: their bundle is not the one
#   4.5 re-verified, and A ran its G0 (g0a-at 07:16:16Z) BEFORE its version call (07:18:01Z). Cases r1-r4 record that; r5/r6 use
#   them with only those two facts edited.
# FIXTURE inputs are derived from REAL ones by the edit named on their first line ("[FIXTURE r9] ..."). They exist because no
# rehearsal made a version call or a gate call AFTER its Phase 4, and no rehearsal produced an A2 PASS (the fixture host is not
# in A-2's expected state). The checker refuses any input with a "[FIXTURE r9]" line, so the committed fixtures cannot reach a
# decision: cases use UNMARKED copies made at run time under evidence/unmarked/ (deleted on exit, never committed), and the
# production-path cases also shift every time to this run's clock (production has no --now). Writes evidence/inputs/*,
# evidence/<case>.out and evidence/summary.txt; exit 0 only if every case gives its expected result.
set -uo pipefail; export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd); R=$(cd "$HERE/../.." && pwd); EV=$HERE/evidence; IN=$EV/inputs
CHK=$R/review-fixes-r9-20261128/accept/afldb-gate-accept.sh; SUMS=$R/review-fixes-r9-20261128/accept/SHA256SUMS
H=$R/review-fixes-r8-20261128/procedure-harness/logs; P=t12e46305; V=$R/review-fixes-r8-20261128/runs-f8a63bb3/verify; Q=tf8a63bb3
rm -rf "$IN"; mkdir -p "$IN"; rm -f "$EV"/*.out "$EV/summary.txt"
# from the first line matching $1 through the first later line matching $2 ($4 = last: start at the LAST match of $1)
cut_() { awk -v s="$1" -v e="$2" -v last="${4:-}" 'NR==FNR { if ($0 ~ s) { n=FNR; if (!first) first=FNR } next }
  FNR >= (last ? n : first) && (last ? n : first) { print; if ($0 ~ e) exit }' "$3" "$3"; }
fx() { printf '[FIXTURE r9] %s\n' "$1"; }

# ---- REAL inputs
cut_ '^== afldb-owner-checks' '^OWNER CHECKS RESULT' "$H/$P-install.log" > "$IN/real-oc-3.12-blocked.txt"
cut_ '^== afldb-owner-checks' '^OWNER CHECKS RESULT' "$H/$P-login-2-reverify.log" > "$IN/real-oc-4.4-pass.txt"
{ cut_ '^== verify-backup-install [0-9]' '^BACKUP INSTALL RESULT ' "$H/$P-install.log"
  cut_ '^== verify-backup-install --as-arm' '^BACKUP INSTALL RESULT ' "$H/$P-install.log"
  cut_ '^== verify-verify-install' '^VERIFY-INSTALL RESULT' "$H/$P-install.log" last; } > "$IN/real-reverify-3.5-3.6-3.11-pre-phase4.txt"
cut_ '^== verify-backup-install [0-9]' '^VERIFY-INSTALL RESULT' "$H/$P-login-2-reverify.log" | grep -v '^R8P ' > "$IN/real-reverify-4.5-post-phase4.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT VERSION .*host=streamanator' "$H/$P-wrapper-version.log" > "$IN/real-version-3.13-pre-phase4.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT VERSION PASS .*role=offhost' "$V/$Q-j-version-exit.log" > "$IN/real-version-both-pass.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT G0 ' "$V/$Q-a-g0-success.log" > "$IN/real-g0-pass.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT A2 ' "$V/$Q-c-a2-whole.log" > "$IN/real-a2-stop-attributed.txt"
A9=$R/review-fixes-r9-20261128/offhost/evidence/dev; A=r9oq2
cut_ '^== afldb-verify-call' '^OWNER VERDICT VERSION PASS .*role=offhost' "$A9/$A-j-version-exit.log" > "$IN/real-r9-version-fixture-qualified.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT VERSION STOP .*role=offhost' "$A9/$A-j-version-exit.log" last > "$IN/real-r9-version-unqualified.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT G0 ' "$A9/$A-a-g0-success.log" > "$IN/real-r9-g0-pass-fixture-qualified.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT G0 ' "$A9/$A-k-offhost-qualification.log" > "$IN/real-r9-g0-stop-unqualified.txt"
cut_ '^== afldb-verify-call' '^OWNER VERDICT A2 ' "$A9/$A-c-a2-whole.log" > "$IN/real-r9-a2-stop-attributed.txt"

# ---- FIXTURE inputs (each derived from a REAL one)
# The r9 wrapper (agent A, worktree text of 28 Nov) appends "qualification=<none|pinned|FIXTURE> qual-sha256=<sha|none>" to every
# VERSION and G0 verdict line, names the qualified off-host endpoint (host=<H>, G0 "offhost=<H>"), and prints the off-host line
# 'OWNER VERDICT VERSION STOP ... host=none role=offhost reason="no qualified off-host endpoint" ...' when none is qualified. The
# REAL transcripts are r8 wrapper output, so the fixtures below add those fields; FQ and the host r9-fixture-offhost are fixtures.
FQ=$(printf 'r9 accept fixture qualification pin\n' | sha256sum | cut -c1-64); FH=r9-fixture-offhost
{ fx "real-version-both-pass.txt with every T05:00: time moved to T05:23: (after the 4.4/4.5 outputs), the off-host host renamed $FH and the r9 qualification fields (FIXTURE, $FQ) appended to both verdict lines"
  sed 's/T05:00:/T05:23:/g; s/host=streamanator/host='$FH'/g' "$IN/real-version-both-pass.txt" \
    | sed -E 's/^(OWNER VERDICT VERSION PASS .*)$/\1 qualification=FIXTURE qual-sha256='$FQ'/'; } > "$IN/fx-version-post.txt"
{ fx "real-version-both-pass.txt with T05:00: moved to T05:23:, cut after the production verdict, which gets 'qualification=none qual-sha256=none', then the r9 off-host STOP line for no qualified endpoint"
  sed 's/T05:00:/T05:23:/g' "$IN/real-version-both-pass.txt" | sed '/^OWNER VERDICT VERSION PASS .*role=prod/q' \
    | sed -E 's/^(OWNER VERDICT VERSION PASS .*)$/\1 qualification=none qual-sha256=none/'
  echo 'OWNER VERDICT VERSION STOP transport=rehearsal host=none role=offhost reason="no qualified off-host endpoint" qualification=none qual-sha256=none'; } > "$IN/fx-version-post-offhost-unqualified.txt"
{ fx "fx-version-post.txt with the production verdict line relayed (prefixed as the wrapper prefixes host text)"
  sed 1d "$IN/fx-version-post.txt" | sed 's/^OWNER VERDICT VERSION PASS \(.*role=prod\)/[relayed, neutralised] OWNER VERDICT VERSION PASS \1/'; } > "$IN/fx-version-relayed-prod.txt"
{ fx "real-g0-pass.txt with every T04:59: time moved to T05:25: (after fx-version-post.txt), the off-host host renamed $FH, and the r9 fields offhost=$FH and qualification=FIXTURE qual-sha256=$FQ added to the verdict line"
  sed 's/T04:59:/T05:25:/g; s/host=streamanator/host='$FH'/g' "$IN/real-g0-pass.txt" \
    | sed -E 's/^(OWNER VERDICT G0 PASS .*) g0b-nonce=(.*)$/\1 offhost='$FH' g0b-nonce=\2 qualification=FIXTURE qual-sha256='$FQ'/'; } > "$IN/fx-g0-pass-post.txt"
{ fx "fx-g0-pass-post.txt with a different qual-sha256 on the G0 verdict (a G0 from another qualification than the version check)"
  sed 1d "$IN/fx-g0-pass-post.txt" | sed -E 's/qual-sha256=[0-9a-f]{64}$/qual-sha256='"$(printf 'other\n' | sha256sum | cut -c1-64)"'/'; } > "$IN/fx-g0-pass-post-other-qual.txt"
{ fx "real-a2-stop-attributed.txt with every T04:59: time moved to T05:25: (after fx-version-post.txt); still a STOP"
  sed 's/T04:59:/T05:25:/g' "$IN/real-a2-stop-attributed.txt"; } > "$IN/fx-a2-stop-attributed-post.txt"
{ fx "fx-a2-stop-attributed-post.txt reduced to its header, RESULT, SCOPE and verdict lines, RESULT and verdict flipped STOP->PASS exit=1->0 (no rehearsal produced an A2 PASS)"
  sed 1d "$IN/fx-a2-stop-attributed-post.txt" | grep -E '^(== |AFLDB-VERIFY RESULT |A2 SCOPE: |OWNER VERDICT )' \
    | sed -E 's/^(AFLDB-VERIFY RESULT A2|OWNER VERDICT A2) STOP /\1 PASS /; s/ exit=1( |$)/ exit=0\1/'; } > "$IN/fx-a2-pass-post.txt"
{ fx "fx-a2-stop-attributed-post.txt with a relayed A2 PASS line inserted before the wrapper's own STOP verdict"
  sed 1d "$IN/fx-a2-stop-attributed-post.txt" | sed '$d'
  grep '^OWNER VERDICT A2 PASS' "$IN/fx-a2-pass-post.txt" | sed 's/^/[relayed, neutralised] /'
  tail -n 1 "$IN/fx-a2-stop-attributed-post.txt"; } > "$IN/fx-a2-relayed-pass-before-stop.txt"
{ fx "fx-a2-pass-post.txt with its final verdict line relayed, i.e. no line of the wrapper's own"
  sed 1d "$IN/fx-a2-pass-post.txt" | sed 's/^OWNER VERDICT A2 PASS/[relayed, neutralised] OWNER VERDICT A2 PASS/'; } > "$IN/fx-a2-relayed-pass-last.txt"
# r9 (R9-F-1): 4.4 and 4.5 are saved with a root-printed "BOOT-ID <boot_id without dashes>" first line. The t12e46305 run predates
# that line, so the fixtures below put it first; BT is the boot= of every rehearsal RESULT line in these inputs (one streamanator boot).
BT=c3524e4759ab4e0f8050875471b56b12; BX=0123456789abcdef0123456789abcdef
{ fx "real-oc-4.4-pass.txt with the line 'BOOT-ID $BT' put first, as the r9 4.4 command saves it"
  echo "BOOT-ID $BT"; cat "$IN/real-oc-4.4-pass.txt"; } > "$IN/fx-oc-4.4-bootid.txt"
{ fx "real-reverify-4.5-post-phase4.txt with the line 'BOOT-ID $BT' put first, as the r9 4.5 command saves it"
  echo "BOOT-ID $BT"; cat "$IN/real-reverify-4.5-post-phase4.txt"; } > "$IN/fx-reverify-4.5-bootid.txt"
{ fx "real-oc-4.4-pass.txt with the line 'BOOT-ID $BX' put first (owner checks from another boot, or another host)"
  echo "BOOT-ID $BX"; cat "$IN/real-oc-4.4-pass.txt"; } > "$IN/fx-oc-4.4-bootid-other.txt"
{ fx "fx-reverify-4.5-bootid.txt with the --as-arm part (its header through its result line) deleted"
  sed 1d "$IN/fx-reverify-4.5-bootid.txt" | sed '/^== verify-backup-install --as-arm/,/^BACKUP INSTALL RESULT /d'; } > "$IN/fx-reverify-no-as-arm.txt"
{ fx "fx-oc-4.4-bootid.txt with its header time moved to 2026-11-28T05:24:30Z (after fx-version-post.txt)"
  sed 1d "$IN/fx-oc-4.4-bootid.txt" | sed -E 's/^(== afldb-owner-checks \(R6 r8\) )[^ ]+/\12026-11-28T05:24:30Z/'; } > "$IN/fx-oc-pass-late.txt"
{ fx "'BOOT-ID $BT', then real-oc-3.12-blocked.txt, then real-oc-4.4-pass.txt (two runs in one file)"
  echo "BOOT-ID $BT"; cat "$IN/real-oc-3.12-blocked.txt" "$IN/real-oc-4.4-pass.txt"; } > "$IN/fx-oc-two-runs.txt"
{ fx "fx-oc-4.4-bootid.txt without its last line (the result line)"
  sed 1d "$IN/fx-oc-4.4-bootid.txt" | sed '$d'; } > "$IN/fx-oc-no-result.txt"
{ fx "fx-g0-pass-post.txt with every T05:25: time moved to T08:25: (more than 3 h after the 4.4 owner checks of 05:21:46Z)"
  sed 1d "$IN/fx-g0-pass-post.txt" | sed 's/T05:25:/T08:25:/g'; } > "$IN/fx-g0-pass-post-late.txt"
{ fx "fx-g0-pass-post.txt with boot $BX on the G0a RESULT line and as g0a-boot= on the verdict (a G0 from another production boot)"
  sed 1d "$IN/fx-g0-pass-post.txt" | sed -E '/^AFLDB-VERIFY RESULT G0 PASS /s/ boot=[0-9a-f]{32} / boot='$BX' /; /^OWNER VERDICT G0 PASS /s/ g0a-boot=[0-9a-f]{32} / g0a-boot='$BX' /'; } > "$IN/fx-g0-pass-post-other-boot.txt"
{ fx "fx-oc-4.4-bootid.txt with its header time moved 4 h back, to 2026-11-28T01:21:46Z (stale owner checks, fresh 4.5 and verdict)"
  sed 1d "$IN/fx-oc-4.4-bootid.txt" | sed -E 's/^(== afldb-owner-checks \(R6 r8\) )[^ ]+/\12026-11-28T01:21:46Z/'; } > "$IN/fx-oc-4.4-stale.txt"
{ fx "fx-reverify-4.5-bootid.txt with every 2026-11-28T05:21: time moved 4 h back, to 2026-11-28T01:21: (stale 4.5, fresh owner checks and verdict)"
  sed 1d "$IN/fx-reverify-4.5-bootid.txt" | sed 's/2026-11-28T05:21:/2026-11-28T01:21:/g'; } > "$IN/fx-reverify-4.5-stale.txt"
# r9: A's REAL r9oq2 transcripts with ONLY the two facts that block GO edited: the bundle, and the version call's time
AB=3ea412092a3b024bd6520d9106694f874e45335974b6be96a85083ffac2ecb95; TB=58fceba650dcd25ede0e55b25bfcb8a8236c3a4fe6ae6ebd94535832bbd506c8
{ fx "real-r9-version-fixture-qualified.txt with bundle $AB replaced by the 4.5 re-verified $TB and every 2026-11-28T07: time moved to 2026-11-28T06: (after 4.4/4.5, before A's G0); no other change"
  sed "s/$AB/$TB/g; s/2026-11-28T07:/2026-11-28T06:/g" "$IN/real-r9-version-fixture-qualified.txt"; } > "$IN/fx-r9-version.txt"
{ fx "real-r9-version-unqualified.txt with the same two edits (bundle, 07: to 06:)"
  sed "s/$AB/$TB/g; s/2026-11-28T07:/2026-11-28T06:/g" "$IN/real-r9-version-unqualified.txt"; } > "$IN/fx-r9-version-unqualified.txt"
{ fx "real-r9-g0-pass-fixture-qualified.txt with bundle $AB replaced by $TB; times unchanged"
  sed "s/$AB/$TB/g" "$IN/real-r9-g0-pass-fixture-qualified.txt"; } > "$IN/fx-r9-g0-pass.txt"
{ fx "real-r9-g0-stop-unqualified.txt with bundle $AB replaced by $TB; times unchanged"
  sed "s/$AB/$TB/g" "$IN/real-r9-g0-stop-unqualified.txt"; } > "$IN/fx-r9-g0-stop-unqualified.txt"
for f in fx-version-post fx-g0-pass-post; do
  { fx "$f.txt with every 2026-11-28T time moved two days on, to 2026-11-30T (a gate two days after the Phase 4 evidence)"
    sed 1d "$IN/$f.txt" | sed "s/2026-11-28T/2026-11-30T/g"; } > "$IN/$f-2days.txt"
done
for f in fx-version-post fx-version-post-offhost-unqualified fx-g0-pass-post fx-a2-pass-post; do
  { fx "$f.txt with transport=rehearsal rewritten to transport=production and qualification=FIXTURE to pinned (exercises the production path)"
    sed 1d "$IN/$f.txt" | sed 's/transport=rehearsal/transport=production/g; s/qualification=FIXTURE/qualification=pinned/g'; } > "$IN/$f-prod.txt"
done

for f in fx-version-post-prod fx-g0-pass-post-prod; do
  { fx "$f.txt with transport=production rewritten to transport=production-stub (a stubbed ssh, R9-F-3): never production"
    sed 1d "$IN/$f.txt" | sed 's/transport=production/transport=production-stub/g'; } > "$IN/${f%-prod}-stub.txt"
done

# ---- r10: the access epoch on every DERIVED fixture (REAL inputs are left as recorded)
AE=5d1e0c2b9a8f7e6d5c4b3a2918070605; AO=0f1e2d3c4b5a69788796a5b4c3d2e1f0   # AE: the epoch of the fixtures; AO: an epoch before a change
for f in "$IN"/fx-*.txt; do
  awk -v ae="$AE" 'NR==1 { print $0 " [+r10: ACCESS-EPOCH " ae " after the BOOT-ID line; access-epoch=" ae " on each production RESULT line]"; next }
    /^AFLDB-VERIFY RESULT [A-Z0-9]+ [A-Z]+ nonce=[0-9a-f]+ host=afldb-prod / && !/ access-epoch=/ { print $0 " access-epoch=" ae; next }
    { print } /^BOOT-ID [0-9a-f]+$/ && !d { print "ACCESS-EPOCH " ae; d = 1 }' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
done
fx10() { printf '[FIXTURE r9] [r10] %s\n' "$1"; }
for f in fx-oc-4.4-bootid fx-reverify-4.5-bootid; do
  { fx10 "$f.txt with ACCESS-EPOCH $AO: saved BEFORE a same-boot access change (afldb-phase4.sh backout or invalidate wrote $AE after it)"
    sed 1d "$IN/$f.txt" | sed "s/^ACCESS-EPOCH $AE\$/ACCESS-EPOCH $AO/"; } > "$IN/$f-epoch-before.txt"
  { fx10 "$f.txt with ACCESS-EPOCH none (the host has no recorded access state: no afldb-phase4.sh change ever ran)"
    sed 1d "$IN/$f.txt" | sed "s/^ACCESS-EPOCH $AE\$/ACCESS-EPOCH none/"; } > "$IN/$f-epoch-none.txt"
  { fx10 "$f.txt without its ACCESS-EPOCH line (saved with the r9 command)"
    sed 1d "$IN/$f.txt" | sed '/^ACCESS-EPOCH /d'; } > "$IN/$f-no-epoch.txt"
done
for f in fx-version-post fx-version-post-offhost-unqualified fx-g0-pass-post fx-a2-pass-post; do
  { fx10 "$f.txt with access-epoch=$AO on its production RESULT line: made BEFORE the access change"
    sed 1d "$IN/$f.txt" | sed "s/ access-epoch=$AE\$/ access-epoch=$AO/"; } > "$IN/$f-epoch-before.txt"
  { fx10 "$f.txt with access-epoch=none on its production RESULT line"
    sed 1d "$IN/$f.txt" | sed "s/ access-epoch=$AE\$/ access-epoch=none/"; } > "$IN/$f-epoch-none.txt"
  { fx10 "$f.txt without access-epoch= on its production RESULT line (an r9 verifier)"
    sed 1d "$IN/$f.txt" | sed "s/ access-epoch=$AE\$//"; } > "$IN/$f-no-epoch.txt"
done

# ---- r12 (F1): the reviewed wrapper packet digest WPX, and every wrapper transcript stamped with it (see the header)
R7S=$R/review-fixes-r7-20261128/verify/SHA256SUMS
WPX=$(git -C "$R" show "HEAD:./review-fixes-r7-20261128/verify/SHA256SUMS" 2> /dev/null | sha256sum | cut -c1-64)
[ "$(git -C "$R" cat-file -t "HEAD:./review-fixes-r7-20261128/verify/SHA256SUMS" 2> /dev/null)" = blob ] && [ "$WPX" = "$(sha256sum < "$R7S" | cut -c1-64)" ] \
  || { echo "STOP the wrapper packet's SHA256SUMS at HEAD is absent or differs from the working tree: commit it, then run this suite"; exit 2; }
WHX='^(== afldb-verify-call [^ ]+ mode=[^ ]+ transport=[^ ]+ pinned-bundle=[0-9a-f]{64}) (key=)'
NWS=0; for f in "$IN"/*.txt; do grep -qE "$WHX" "$f" || continue; sed -i -E "s/$WHX/\1 wrapper-packet=$WPX \2/" "$f"; NWS=$((NWS + 1)); done
echo "[r12] wrapper-packet=$WPX (the reviewed packet at HEAD) inserted into the wrapper header of $NWS input transcript(s)" | tee -a "$EV/summary.txt"

# ---- run-time copies. The checker refuses any input with a "[FIXTURE r9]" line, so every case that is meant to reach a decision
# on a fixture gets an UNMARKED copy (its marker line removed), made here under evidence/unmarked/ and deleted on exit: unmarked
# copies are never committed. Production has no --now, so the production-path cases (p3, p4, n30, n31) also move every ISO time in
# their four inputs by one offset, putting the verdict 2 min before this run's real clock; their .out lines differ on each run.
TSRE='[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z'
cd "$EV" || exit 2; I=inputs; U=unmarked   # relative, so that the evidence does not carry this clone's path
rm -rf "$U"; mkdir -p "$U"; trap 'rm -rf "$EV/$U"' EXIT
for f in "$I"/fx-*.txt; do sed 1d "$f" > "$U/${f#"$I"/}"; done
shift_now() { # name file...: copies under $U/name with every ISO time moved so that the latest is now - 120 s (two-phase: no collision)
  local d=$U/$1 off t k=0 s1= s2= ref; shift; mkdir -p "$d"
  ref=$(grep -ohE "$TSRE" "$@" | sort | tail -n 1); off=$(( $(date -u +%s) - 120 - $(date -u -d "$ref" +%s) ))
  for t in $(grep -ohE "$TSRE" "$@" | sort -u); do k=$((k + 1))
    s1+="s/$t/@@T$k@@/g;"; s2+="s/@@T$k@@/$(date -u -d "@$(( $(date -u -d "$t" +%s) + off ))" +%FT%TZ)/g;"; done
  for f in "$@"; do sed "$s1" "$f" | sed "$s2" > "$d/$(basename "$f")"; done; }

# ---- the confirm input (r10 round 2): mkconf out template clock [epoch]: a copy of a version transcript with the wrapper header
# time and the production RESULT at= set to clock - 60 s (and, when given, that RESULT's access-epoch replaced)
mkconf() {
  local out=$1 tpl=$2 clk=$3 ep=${4:-} t; t=$(date -u -d "@$(( $(date -u -d "$clk" +%s) - 60 ))" +%FT%TZ)
  sed -E -e "s/^(== afldb-verify-call )$TSRE( mode=version )/\1$t\2/" \
    -e "/^AFLDB-VERIFY RESULT VERSION PASS nonce=[0-9a-f]+ host=afldb-prod /s/ at=$TSRE / at=$t /" "$tpl" > "$out"
  [ -z "$ep" ] || sed -i -E "/^AFLDB-VERIFY RESULT VERSION PASS nonce=[0-9a-f]+ host=afldb-prod /s/ access-epoch=[^ ]+$/ access-epoch=$ep/" "$out"
}
# ---- r11: the scratch repository GS (a byte-identical copy of the checker and SHA256SUMS at their repository paths) and its
# authority GB (a bare repository: refs/heads/main and the annotated tag refs/tags/afldb-gate-reviewed). C0 holds no pin. The r10
# pin cases add commits C1-C4 to GS later; pub publishes a commit as reviewed (main and the tag both moved to it).
TD=$(mktemp -d); trap 'rm -rf "$EV/$U" "$TD"' EXIT; GS=$TD/clone; GB=$TD/authority.git
furl() { if command -v cygpath > /dev/null 2>&1; then printf 'file:///%s' "$(cygpath -m "$1")"; else printf 'file://%s' "$1"; fi; }
GAURL=$(furl "$GB")
RP=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128; GC=$GS/$RP/accept/afldb-gate-accept.sh
mkdir -p "$GS/$RP/accept" "$GS/$RP/offhost"; cp "$CHK" "$GC"; cp "$SUMS" "$GS/$RP/accept/SHA256SUMS"
cmp -s "$CHK" "$GC" && cmp -s "$SUMS" "$GS/$RP/accept/SHA256SUMS" || { echo "STOP checker copy differs"; exit 2; }
# the repository's real .gitattributes (LF everywhere): a Windows checkout under core.autocrlf=true then writes LF bytes, as the
# owner's real clone does (without it, a restored or cloned checker is CRLF, and part (i) rightly refuses it as not committed bytes)
cp "$R/../../../../../.gitattributes" "$GS/.gitattributes" || { echo "STOP no .gitattributes"; exit 2; }
# r11 round 2 (F1): the wrapper packet $R7/verify, whose tree (g) compares between --pin-rev and HEAD (one real file stands for it)
R7V=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify; mkdir -p "$GS/$R7V"
cp -r "$R/review-fixes-r7-20261128/verify/." "$GS/$R7V/" && cmp -s "$R7S" "$GS/$R7V/SHA256SUMS" || { echo "STOP no wrapper packet"; exit 2; }   # r12: the whole packet
gg() { git -C "$GS" -c user.name=r11-accept-test -c user.email=r11-accept-test@invalid -c commit.gpgsign=false -c tag.gpgsign=false "$@" > /dev/null; }
gg init -q -b main; gg add -A; gg commit -q -m 'C0: checker, no qualification pin'; C0=$(git -C "$GS" rev-parse HEAD)
git init -q --bare "$GB" || exit 2
pub() { # [commit]: the authority's main and its review record (annotated tag) both at that commit (default HEAD)
  local c; c=$(git -C "$GS" rev-parse "${1:-HEAD}"); gg tag -f -a -m "reviewed $c" afldb-gate-reviewed "$c"
  gg push -q -f "$GB" "$c:refs/heads/main" "+refs/tags/afldb-gate-reviewed:refs/tags/afldb-gate-reviewed"
  [ "$(git -C "$GB" rev-parse refs/heads/main)" = "$c" ] && [ "$(git -C "$GB" rev-parse 'refs/tags/afldb-gate-reviewed^{commit}')" = "$c" ] || { echo "STOP publish $c failed"; exit 2; }; }
pub
echo "[r11] scratch authority $GAURL: main and refs/tags/afldb-gate-reviewed at C0 $C0" | tee -a "$EV/summary.txt"

# ---- cases: id | expected final line prefix (or USAGE) | expected failed= list (empty for GO) | checker arguments
# r11: a production case (no --rehearsal) runs ${CHKX:-$GC} with AFLDB_ACCEPT_AUTHORITY_STUB=${STUB-$GAURL}; a rehearsal case runs
# ${CHKX:-$CHK} without it (or with RSTUB when set). Optional: WANTRE / WANTRE2 (an ERE some output line must match), NOTRE (one
# no output line may match), STUBV=<commit> (the stub verified that HEAD, every other part printed PASS, and NPASSL PASS lines).
NPASS=0; NFAIL=0
case_() {
  local id=$1 want=$2 wfail=$3 out last got_fail ok a clk tpl prod=1; shift 3
  [[ " $* " == *" --rehearsal "* ]] && prod=
  if [ -z "${NOCONF:-}" ] && [[ " $* " != *" --confirm "* ]]; then
    clk=; tpl=$U/fx-version-post-prod.txt; for a in "$@"; do [ "${prev:-}" = --now ] && clk=$a; [ "$a" = --rehearsal ] && tpl=$U/fx-version-post.txt; prev=$a; done; prev=
    [ -n "$clk" ] || clk=$(date -u +%FT%TZ)
    mkdir -p "$U/cf"; mkconf "$U/cf/$id-confirm.txt" "$tpl" "$clk"; set -- "$@" --confirm "$U/cf/$id-confirm.txt"
  fi
  # r12: a production case passes the reviewed packet digest, as ws-accept does (NOWP: none; a case may name its own)
  if [ -n "$prod" ] && [ -z "${NOWP:-}" ] && [[ " $* " != *" --wrapper-packet "* ]]; then set -- "$@" --wrapper-packet "$WPX"; fi
  if [ -n "$prod" ]; then out=$(AFLDB_ACCEPT_AUTHORITY_STUB=${STUB-$GAURL} bash "${CHKX:-$GC}" "$@" 2>&1); rc=$?
  elif [ -n "${RSTUB+x}" ]; then out=$(AFLDB_ACCEPT_AUTHORITY_STUB=$RSTUB bash "${CHKX:-$CHK}" "$@" 2>&1); rc=$?
  else out=$(env -u AFLDB_ACCEPT_AUTHORITY_STUB bash "${CHKX:-$CHK}" "$@" 2>&1); rc=$?; fi
  printf '%s\n' "== case $id: ${prod:+AFLDB_ACCEPT_AUTHORITY_STUB=<${STUB-scratch authority}> }bash afldb-gate-accept.sh $*" "$out" "== exit $rc" > "$EV/$id.out"
  last=$(tail -n 1 <<< "$out"); got_fail=$(sed -nE 's/.* NO-GO failed=([^ ]+) .*/\1/p' <<< "$last")
  ok=0
  if [ "$want" = USAGE ]; then [ $rc = 2 ] && [[ $last == "refused: "* ]] && ok=1
  else [[ $last == "$want"* ]] && [ "$got_fail" = "$wfail" ] && { [[ $want == *" GO"* ]] && [ $rc = 0 ] || { [[ $want == *NO-GO* ]] && [ $rc = 1 ]; }; } && ok=1; fi
  [ -n "${WANTRE:-}" ] && ! grep -qE -- "$WANTRE" <<< "$out" && ok=0
  [ -n "${WANTRE2:-}" ] && ! grep -qE -- "$WANTRE2" <<< "$out" && ok=0
  [ -n "${NOTRE:-}" ] && grep -qE -- "$NOTRE" <<< "$out" && ok=0
  if [ -n "${STUBV:-}" ]; then
    grep -qE "^INFO authority \(test hook\) verified checker-rev=$STUBV ref=refs/heads/main@$STUBV record=refs/tags/afldb-gate-reviewed@$STUBV " <<< "$out" || ok=0
    grep -qE '^ACCEPT authority FAIL stub: AFLDB_ACCEPT_AUTHORITY_STUB is set' <<< "$out" || ok=0
    grep -E '^ACCEPT [a-z-]+ FAIL ' <<< "$out" | grep -vqE '^ACCEPT authority FAIL ' && ok=0
    [ "$(grep -cE '^ACCEPT [a-z-]+ PASS ' <<< "$out")" = "${NPASSL:-x}" ] || ok=0
  fi
  if [ $ok = 1 ]; then NPASS=$((NPASS + 1)); r=PASS; else NFAIL=$((NFAIL + 1)); r=FAIL; fi
  printf 'CASE %s %s expect="%s failed=%s" got="%s" exit=%s\n' "$id" "$r" "$want" "${wfail:-none}" "$last" "$rc" | tee -a "$EV/summary.txt"
}
N5="--now 2026-11-28T05:40:00Z"; N7="--now 2026-11-28T07:30:00Z"   # test clocks (rehearsal only): 15 min after p1's verdict; after r5's
OK4="--owner-checks $U/fx-oc-4.4-bootid.txt --reverify $U/fx-reverify-4.5-bootid.txt"
# Astra's counterexample: installs PASS, VERSION PASS, a gate PASS, owner checks still BLOCKED on B1/B2/B3
case_ ce1-real-release-g0  "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "owner-checks,reverify,version,verdict" --rehearsal $N5 --gate release-g0 \
  --owner-checks $I/real-oc-3.12-blocked.txt --reverify $I/real-reverify-3.5-3.6-3.11-pre-phase4.txt --version $I/real-version-3.13-pre-phase4.txt --verdict $I/real-g0-pass.txt --verdict-exit 0
case_ ce2-real-ng-pre      "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "owner-checks,reverify,version" --rehearsal $N5 --gate ng-pre \
  --owner-checks $I/real-oc-3.12-blocked.txt --reverify $I/real-reverify-3.5-3.6-3.11-pre-phase4.txt --version $I/real-version-3.13-pre-phase4.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
case_ ce3-isolated-release-g0 "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "owner-checks,reverify,version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $I/real-oc-3.12-blocked.txt --reverify $I/real-reverify-3.5-3.6-3.11-pre-phase4.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ ce4-isolated-ng-pre  "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "owner-checks,reverify,version" --rehearsal $N5 --gate ng-pre \
  --owner-checks $I/real-oc-3.12-blocked.txt --reverify $I/real-reverify-3.5-3.6-3.11-pre-phase4.txt --version $U/fx-version-post.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
# positive: real post-Phase-4 owner checks and re-verification (BOOT-ID line added); version and gate verdict are FIXTURES (see above)
case_ p1-release-g0-rehearsal "GATE ACCEPT REHEARSAL RELEASE-G0 GO" "" --rehearsal $N5 --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ p2-ng-pre-rehearsal-offhost-stop "GATE ACCEPT REHEARSAL NG-PRE GO" "" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post-offhost-unqualified.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
shift_now p3 $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/fx-version-post-prod.txt $U/fx-g0-pass-post-prod.txt
case_ p3-release-g0-production-no-pin-rev "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" --gate release-g0 \
  --owner-checks $U/p3/fx-oc-4.4-bootid.txt --reverify $U/p3/fx-reverify-4.5-bootid.txt --version $U/p3/fx-version-post-prod.txt --verdict $U/p3/fx-g0-pass-post-prod.txt --verdict-exit 0
shift_now p4 $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/fx-version-post-offhost-unqualified-prod.txt $U/fx-a2-pass-post-prod.txt
STUBV=$C0 NPASSL=8 case_ p4-ng-pre-production "GATE ACCEPT NG-PRE NO-GO" "authority" --gate ng-pre \
  --owner-checks $U/p4/fx-oc-4.4-bootid.txt --reverify $U/p4/fx-reverify-4.5-bootid.txt --version $U/p4/fx-version-post-offhost-unqualified-prod.txt --verdict $U/p4/fx-a2-pass-post-prod.txt --verdict-exit 0
# negative cases
case_ n1-a2-stop-attributed "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post.txt --verdict $U/fx-a2-stop-attributed-post.txt --verdict-exit 1
case_ n2-a2-stop-attributed-exit0 "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post.txt --verdict $U/fx-a2-stop-attributed-post.txt --verdict-exit 0
case_ n3-a2-stop-real "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post.txt --verdict $I/real-a2-stop-attributed.txt --verdict-exit 1
case_ n4-version-from-phase3 "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "version" --rehearsal $N5 --gate ng-pre $OK4 --version $I/real-version-3.13-pre-phase4.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
case_ n5-owner-checks-after-version "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-pass-late.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n6-gate-before-version "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "verdict" --rehearsal $N5 --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $I/real-g0-pass.txt --verdict-exit 0
case_ n7-reverify-saved-before-phase4 "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "reverify,version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-4.4-bootid.txt --reverify $I/real-reverify-3.5-3.6-3.11-pre-phase4.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n8-no-as-arm "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "reverify,version,verdict" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-4.4-bootid.txt --reverify $U/fx-reverify-no-as-arm.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n9-relayed-pass-before-stop "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post.txt --verdict $U/fx-a2-relayed-pass-before-stop.txt --verdict-exit 0
case_ n10-relayed-pass-last "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post.txt --verdict $U/fx-a2-relayed-pass-last.txt --verdict-exit 0
case_ n11-relayed-version "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "version,verdict" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-relayed-prod.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
case_ n12-rehearsal-for-real-gate "GATE ACCEPT RELEASE-G0 NO-GO" "version,verdict,authority,pin,wrapper" --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0   # r13: (j) judges the mode/transport line too
case_ n13-production-with-rehearsal-flag "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version,verdict,wrapper" --rehearsal $N5 --gate release-g0 $OK4 --version $U/fx-version-post-prod.txt --verdict $U/fx-g0-pass-post-prod.txt --verdict-exit 0   # r13: (j) judges the mode/transport line too
case_ n14-a2-pass-exit1 "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 1
case_ n15-owner-checks-two-runs "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "owner-checks,version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-two-runs.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n16-owner-checks-no-result "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "owner-checks,version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-no-result.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n17-release-g0-given-a2 "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "verdict,wrapper" --rehearsal $N5 --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0   # r13: (j) judges the mode/transport line too
case_ n18-release-g0-offhost-unqualified "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version,verdict" --rehearsal $N5 --gate release-g0 $OK4 --version $U/fx-version-post-offhost-unqualified.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n19-g0-other-qualification "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "verdict" --rehearsal $N5 --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post-other-qual.txt --verdict-exit 0
case_ n20-phase4-evidence-2days "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "fresh" --rehearsal --now 2026-11-30T05:40:00Z --gate release-g0 $OK4 --version $U/fx-version-post-2days.txt --verdict $U/fx-g0-pass-post-2days.txt --verdict-exit 0
# R9-F-1: freshness, boot binding, fixture refusal, exact production transport
case_ n21-verdict-over-3h-after-4.4 "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "fresh" --rehearsal --now 2026-11-28T08:40:00Z --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post-late.txt --verdict-exit 0
case_ n22-check-over-1h-after-verdict "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "fresh" --rehearsal --now 2026-11-28T06:30:00Z --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n23-verdict-ahead-of-clock "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "confirm,fresh" --rehearsal --now 2026-11-28T05:10:00Z --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n24-boot-id-mismatch-owner-checks "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-4.4-bootid-other.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n25-boot-mismatch-verdict "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "verdict" --rehearsal $N5 --gate release-g0 $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post-other-boot.txt --verdict-exit 0
case_ n26-no-boot-id-owner-checks "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "owner-checks,version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $I/real-oc-4.4-pass.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n27-no-boot-id-reverify "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "reverify,version" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-4.4-bootid.txt --reverify $I/real-reverify-4.5-post-phase4.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n28-fixture-marked-all "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "owner-checks,reverify,version,verdict" --rehearsal $N5 --gate release-g0 \
  --owner-checks $I/fx-oc-4.4-bootid.txt --reverify $I/fx-reverify-4.5-bootid.txt --version $I/fx-version-post.txt --verdict $I/fx-g0-pass-post.txt --verdict-exit 0
case_ n29-fixture-marked-production "GATE ACCEPT RELEASE-G0 NO-GO" "owner-checks,reverify,version,verdict,authority,pin" --gate release-g0 \
  --owner-checks $I/fx-oc-4.4-bootid.txt --reverify $I/fx-reverify-4.5-bootid.txt --version $I/fx-version-post-prod.txt --verdict $I/fx-g0-pass-post-prod.txt --verdict-exit 0
shift_now n30 $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/fx-version-post-stub.txt $U/fx-g0-pass-post-stub.txt
# r13: (j) judges the mode/transport line too (n30)
case_ n30-production-stub "GATE ACCEPT RELEASE-G0 NO-GO" "version,verdict,authority,pin,wrapper" --gate release-g0 \
  --owner-checks $U/n30/fx-oc-4.4-bootid.txt --reverify $U/n30/fx-reverify-4.5-bootid.txt --version $U/n30/fx-version-post-stub.txt --verdict $U/n30/fx-g0-pass-post-stub.txt --verdict-exit 0
case_ n31-now-without-rehearsal USAGE "" --gate release-g0 --now 2026-11-28T05:40:00Z \
  --owner-checks $U/p3/fx-oc-4.4-bootid.txt --reverify $U/p3/fx-reverify-4.5-bootid.txt --version $U/p3/fx-version-post-prod.txt --verdict $U/p3/fx-g0-pass-post-prod.txt --verdict-exit 0
# R9-F-11: each of (a) and (b) must be within 3 h before the verdict, so the OLDER decides
case_ n32-stale-owner-checks-fresh-reverify "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "fresh" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-4.4-stale.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ n33-stale-reverify-fresh-owner-checks "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "fresh" --rehearsal $N5 --gate release-g0 \
  --owner-checks $U/fx-oc-4.4-bootid.txt --reverify $U/fx-reverify-4.5-stale.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
# r9 wrapper transcripts (agent A, r9oq2): r1-r4 verbatim, r5-r8 with only the bundle and version time edited
case_ r1-r9-real-g0-pass "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version,verdict" --rehearsal $N7 --gate release-g0 $OK4 --version $I/real-r9-version-fixture-qualified.txt --verdict $I/real-r9-g0-pass-fixture-qualified.txt --verdict-exit 0
case_ r2-r9-real-g0-unqualified "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version,verdict" --rehearsal $N7 --gate release-g0 $OK4 --version $I/real-r9-version-unqualified.txt --verdict $I/real-r9-g0-stop-unqualified.txt --verdict-exit 1
case_ r3-r9-real-a2-stop "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "version,verdict" --rehearsal $N7 --gate ng-pre $OK4 --version $I/real-r9-version-unqualified.txt --verdict $I/real-r9-a2-stop-attributed.txt --verdict-exit 1
case_ r4-r9-real-g0-pass-production "GATE ACCEPT RELEASE-G0 NO-GO" "version,verdict,authority,pin,wrapper" --gate release-g0 $OK4 --version $I/real-r9-version-fixture-qualified.txt --verdict $I/real-r9-g0-pass-fixture-qualified.txt --verdict-exit 0   # r13: (j) judges the mode/transport line too
case_ r5-r9-g0-pass "GATE ACCEPT REHEARSAL RELEASE-G0 GO" "" --rehearsal $N7 --gate release-g0 $OK4 --version $U/fx-r9-version.txt --verdict $U/fx-r9-g0-pass.txt --verdict-exit 0
case_ r6-r9-g0-unqualified-version "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version,verdict" --rehearsal $N7 --gate release-g0 $OK4 --version $U/fx-r9-version-unqualified.txt --verdict $U/fx-r9-g0-pass.txt --verdict-exit 0
case_ r7-r9-g0-stop-unqualified "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "version,verdict" --rehearsal $N7 --gate release-g0 $OK4 --version $U/fx-r9-version-unqualified.txt --verdict $U/fx-r9-g0-stop-unqualified.txt --verdict-exit 1
case_ r8-r9-ng-pre-g0-verdict "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict,wrapper" --rehearsal $N7 --gate ng-pre $OK4 --version $U/fx-r9-version-unqualified.txt --verdict $U/fx-r9-g0-pass.txt --verdict-exit 0   # r13: (j) judges the mode/transport line too
# ---- r10 (Astra case 3): the access epoch. A saved PASS followed by a same-boot access change: every part made before the change
# carries the OLD epoch AO, every part after it the new AE. Only a fresh 4.4, 4.5, 4.6 and a new gate call (all AE) can give GO.
REG="--rehearsal $N5 --gate release-g0"; NGP="--rehearsal $N5 --gate ng-pre"
case_ e1-saved-4.4-4.5-then-change "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "access" $REG --owner-checks $U/fx-oc-4.4-bootid-epoch-before.txt --reverify $U/fx-reverify-4.5-bootid-epoch-before.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ e2-saved-4.4-to-4.6-then-change "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "access" $REG --owner-checks $U/fx-oc-4.4-bootid-epoch-before.txt --reverify $U/fx-reverify-4.5-bootid-epoch-before.txt --version $U/fx-version-post-epoch-before.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ e3-only-4.4-before-change "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "access" $REG --owner-checks $U/fx-oc-4.4-bootid-epoch-before.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ e4-ng-pre-saved-then-change "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "access" $NGP --owner-checks $U/fx-oc-4.4-bootid-epoch-before.txt --reverify $U/fx-reverify-4.5-bootid-epoch-before.txt --version $U/fx-version-post-offhost-unqualified-epoch-before.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
case_ e5-epoch-none "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "access" $REG --owner-checks $U/fx-oc-4.4-bootid-epoch-none.txt --reverify $U/fx-reverify-4.5-bootid-epoch-none.txt --version $U/fx-version-post-epoch-none.txt --verdict $U/fx-g0-pass-post-epoch-none.txt --verdict-exit 0
case_ e6-4.4-without-epoch-line "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "access" $REG --owner-checks $U/fx-oc-4.4-bootid-no-epoch.txt --reverify $U/fx-reverify-4.5-bootid.txt --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
case_ e7-r9-verifier-no-epoch "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "access" $NGP $OK4 --version $U/fx-version-post-offhost-unqualified-no-epoch.txt --verdict $U/fx-a2-pass-post-no-epoch.txt --verdict-exit 0
case_ e8-verdict-before-change "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "access" $NGP $OK4 --version $U/fx-version-post-offhost-unqualified.txt --verdict $U/fx-a2-pass-post-epoch-before.txt --verdict-exit 0
shift_now e9 $U/fx-oc-4.4-bootid-epoch-before.txt $U/fx-reverify-4.5-bootid-epoch-before.txt $U/fx-version-post-offhost-unqualified-prod.txt $U/fx-a2-pass-post-prod.txt
case_ e9-production-saved-then-change "GATE ACCEPT NG-PRE NO-GO" "access,authority" --gate ng-pre --owner-checks $U/e9/fx-oc-4.4-bootid-epoch-before.txt --reverify $U/e9/fx-reverify-4.5-bootid-epoch-before.txt --version $U/e9/fx-version-post-offhost-unqualified-prod.txt --verdict $U/e9/fx-a2-pass-post-prod.txt --verdict-exit 0

# ---- r10 (Astra case 2): release-g0 binds the pin of a reviewed revision (--pin-rev). The scratch repository GS (made above,
# r11) holds a byte-identical copy of the checker at its repository path; C0 has no pin (an "old export"), C1 adds a
# production-format pin, C2 replaces it with a fixture-format pin. The verdict inputs get the qual-sha256 of the pin they claim.
# r11: each commit is published as reviewed (pub) before the cases that use it, so the production cases fail ONLY the stub, and
# their expected failed= list gains "authority"; g1 (r10's production GO) asserts the stub verified HEAD and every other part PASS.
printf '%s\n' '# r10 accept test pin (scratch repository only)' 'format=afldb-offhost-qualification-v1' 'host=r9-fixture-offhost' \
  'address=203.0.113.20' 'hostkey=SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' 'record-file=records/q.md' \
  "record-sha256=$(printf 'r10 record\n' | sha256sum | cut -c1-64)" 'qualified-on=2026-11-28' > "$GS/$RP/offhost/QUALIFIED-ENDPOINT"
gg add -A; gg commit -q -m 'C1: production pin'; C1=$(git -C "$GS" rev-parse HEAD); P1=$(sha256sum < "$GS/$RP/offhost/QUALIFIED-ENDPOINT" | cut -c1-64); pub
P2=$(sed -e 's/^format=.*/format=afldb-offhost-qualification-fixture-v1/' "$GS/$RP/offhost/QUALIFIED-ENDPOINT" | { cat; echo 'rehearsal-utc-offset=39600'; } | sha256sum | cut -c1-64)
echo "[r10] scratch pin repository: C0 $C0 (no pin), C1 $C1 (pin sha256 $P1; HEAD for g1-g6); C2 adds the fixture pin (sha256 $P2) before g5, g7, g8; C3/C4 revoke/supersede before g10/g11" | tee -a "$EV/summary.txt"
qcopy() { # name sha file...: unmarked copies under $U/name with qual-sha256=$FQ replaced by sha
  local d=$U/$1 q=$2 f; shift 2; mkdir -p "$d"; for f in "$@"; do sed "s/qual-sha256=$FQ/qual-sha256=$q/g" "$f" > "$d/$(basename "$f")"; done; }
qcopy q1 "$P1" $U/fx-version-post-prod.txt $U/fx-g0-pass-post-prod.txt
shift_now g $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/q1/fx-version-post-prod.txt $U/q1/fx-g0-pass-post-prod.txt
mkdir -p $U/g2; for f in fx-version-post-prod fx-g0-pass-post-prod; do sed "s/qual-sha256=$P1/qual-sha256=$P2/g" $U/g/$f.txt > $U/g2/$f.txt; done
GP="--gate release-g0 --owner-checks $U/g/fx-oc-4.4-bootid.txt --reverify $U/g/fx-reverify-4.5-bootid.txt"
STUBV=$C1 NPASSL=9 WANTRE="^GATE ACCEPT RELEASE-G0 NO-GO failed=authority reason=.authority: stub: AFLDB_ACCEPT_AUTHORITY_STUB is set" \
CHKX=$GC case_ g1-production-pin-rev-reviewed "GATE ACCEPT RELEASE-G0 NO-GO" "authority" $GP --version $U/g/fx-version-post-prod.txt --verdict $U/g/fx-g0-pass-post-prod.txt --verdict-exit 0 --pin-rev $C1
CHKX=$GC case_ g2-production-no-pin-rev "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GP --version $U/g/fx-version-post-prod.txt --verdict $U/g/fx-g0-pass-post-prod.txt --verdict-exit 0
CHKX=$GC case_ g3-production-old-export-c0 "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GP --version $U/g/fx-version-post-prod.txt --verdict $U/g/fx-g0-pass-post-prod.txt --verdict-exit 0 --pin-rev $C0
CHKX=$GC case_ g4-production-pin-not-the-reviewed-one "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GP --version $U/g2/fx-version-post-prod.txt --verdict $U/g2/fx-g0-pass-post-prod.txt --verdict-exit 0 --pin-rev $C1
sed -i 's/^format=.*/format=afldb-offhost-qualification-fixture-v1/' "$GS/$RP/offhost/QUALIFIED-ENDPOINT"; echo 'rehearsal-utc-offset=39600' >> "$GS/$RP/offhost/QUALIFIED-ENDPOINT"
gg add -A; gg commit -q -m 'C2: fixture pin'; C2=$(git -C "$GS" rev-parse HEAD); pub
[ "$(sha256sum < "$GS/$RP/offhost/QUALIFIED-ENDPOINT" | cut -c1-64)" = "$P2" ] || { echo "STOP fixture pin sha256 differs from P2"; exit 2; }
CHKX=$GC case_ g5-production-fixture-pin "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GP --version $U/g2/fx-version-post-prod.txt --verdict $U/g2/fx-g0-pass-post-prod.txt --verdict-exit 0 --pin-rev $C2
CHKX=$GC case_ g6-production-unknown-rev "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GP --version $U/g/fx-version-post-prod.txt --verdict $U/g/fx-g0-pass-post-prod.txt --verdict-exit 0 --pin-rev 0123456789abcdef0123456789abcdef01234567
qcopy q3 "$P2" $U/fx-version-post.txt $U/fx-g0-pass-post.txt; qcopy q4 "$P1" $U/fx-version-post.txt $U/fx-g0-pass-post.txt
CHKX=$GC case_ g7-rehearsal-fixture-pin-rev "GATE ACCEPT REHEARSAL RELEASE-G0 GO" "" $REG $OK4 --version $U/q3/fx-version-post.txt --verdict $U/q3/fx-g0-pass-post.txt --verdict-exit 0 --pin-rev $C2
CHKX=$GC case_ g8-rehearsal-production-pin-rev "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "pin" $REG $OK4 --version $U/q4/fx-version-post.txt --verdict $U/q4/fx-g0-pass-post.txt --verdict-exit 0 --pin-rev $C1
case_ g9-pin-rev-not-hex USAGE "" $REG $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0 --pin-rev HEAD
# r10 round 2 (F2): C1's pin passes only while it is the pin at HEAD. C3 deletes it (revoked); C4 commits another production pin
git -C "$GS" rm -q "$RP/offhost/QUALIFIED-ENDPOINT"; gg commit -q -m 'C3: pin revoked'; C3=$(git -C "$GS" rev-parse HEAD); pub
shift_now g10 $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/q1/fx-version-post-prod.txt $U/q1/fx-g0-pass-post-prod.txt
GP10="--gate release-g0 --owner-checks $U/g10/fx-oc-4.4-bootid.txt --reverify $U/g10/fx-reverify-4.5-bootid.txt --version $U/g10/fx-version-post-prod.txt --verdict $U/g10/fx-g0-pass-post-prod.txt --verdict-exit 0"
CHKX=$GC case_ g10-production-pin-revoked-at-head "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GP10 --pin-rev $C1
mkdir -p "$GS/$RP/offhost"   # git rm removed the emptied directory
git -C "$GS" show "$C1:$RP/offhost/QUALIFIED-ENDPOINT" | sed 's/^address=.*/address=203.0.113.21/' > "$GS/$RP/offhost/QUALIFIED-ENDPOINT"; gg add -A; gg commit -q -m 'C4: another pin'
C4=$(git -C "$GS" rev-parse HEAD); P4=$(sha256sum < "$GS/$RP/offhost/QUALIFIED-ENDPOINT" | cut -c1-64); pub
git -C "$GS" cat-file -e "HEAD:$RP/offhost/QUALIFIED-ENDPOINT" || { echo "STOP C4 has no pin"; exit 2; }
CHKX=$GC case_ g11-production-pin-superseded-at-head "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GP10 --pin-rev $C1
# ---- r10 round 2 (independent review F1): the confirm call. h1 is the reviewer's sequence: 4.4, 4.5, 4.6 and the gate verdict all
# saved with epoch AO, then an access change (epoch AE), then the confirm: NO-GO access. h2 is its control (no change: GO).
H4="--owner-checks $U/fx-oc-4.4-bootid-epoch-before.txt --reverify $U/fx-reverify-4.5-bootid-epoch-before.txt --version $U/fx-version-post-epoch-before.txt --verdict $U/fx-g0-pass-post-epoch-before.txt --verdict-exit 0"
mkdir -p "$U/h"; mkconf "$U/h/cf-after-change.txt" "$U/fx-version-post.txt" 2026-11-28T05:40:00Z
mkconf "$U/h/cf-no-change.txt" "$U/fx-version-post.txt" 2026-11-28T05:40:00Z "$AO"
VAT=$(sed -nE 's/^OWNER VERDICT G0 PASS .* g0a-at=([0-9T:Z-]+) .*/\1/p' "$U/fx-g0-pass-post.txt")
mkconf "$U/h/cf-stale.txt" "$U/fx-version-post.txt" "$(date -u -d "@$(( $(date -u -d "$VAT" +%s) + 120 ))" +%FT%TZ)"   # 1 min after the verdict, about 14 min before N5
mkconf "$U/h/cf-before-verdict.txt" "$U/fx-version-post.txt" "$VAT"
sed -E '/^AFLDB-VERIFY RESULT VERSION PASS nonce=[0-9a-f]+ host=afldb-prod /s/ boot=[0-9a-f]{32} / boot=00000000000000000000000000000000 /' "$U/h/cf-after-change.txt" > "$U/h/cf-other-boot.txt"
case_ h1-all-four-saved-then-change "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "access" $REG $H4 --confirm $U/h/cf-after-change.txt
case_ h2-all-four-saved-no-change "GATE ACCEPT REHEARSAL RELEASE-G0 GO" "" $REG $H4 --confirm $U/h/cf-no-change.txt
case_ h3-confirm-over-10-min "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "confirm" $REG $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0 --confirm $U/h/cf-stale.txt
case_ h4-confirm-before-verdict "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "confirm" $REG $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0 --confirm $U/h/cf-before-verdict.txt
case_ h5-confirm-other-boot "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "confirm" $REG $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0 --confirm $U/h/cf-other-boot.txt
case_ h7-a2-stop-saved-then-change "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "verdict,access" $NGP --owner-checks $U/fx-oc-4.4-bootid-epoch-before.txt --reverify $U/fx-reverify-4.5-bootid-epoch-before.txt --version $U/fx-version-post-offhost-unqualified-epoch-before.txt --verdict $U/fx-a2-stop-attributed-post.txt --verdict-exit 1 --confirm $U/h/cf-after-change.txt
NOCONF=1 case_ h6-no-confirm USAGE "" $REG $OK4 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
# ---- r11: part (i) AUTHORITY. GS is at C4, published as reviewed (main and the annotated tag at C4 on GB). Production cases use
# the ng-pre inputs below (every other part PASS) unless they test (g); the stub FAILs authority even when everything verified.
shift_now i $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/fx-version-post-offhost-unqualified-prod.txt $U/fx-a2-pass-post-prod.txt
NGI="--gate ng-pre --owner-checks $U/i/fx-oc-4.4-bootid.txt --reverify $U/i/fx-reverify-4.5-bootid.txt --version $U/i/fx-version-post-offhost-unqualified-prod.txt --verdict $U/i/fx-a2-pass-post-prod.txt --verdict-exit 0"
SF='^ACCEPT authority FAIL stub: '
echo "[r11] authority cases: GS HEAD C4 $C4 (pin sha256 $P4), C3 $C3 (pin revoked)" | tee -a "$EV/summary.txt"
STUBV=$C4 NPASSL=8 CHKX=$GC case_ i1-production-ng-pre-stub-verified "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
# i2: r10 F2's hole. The owner's clone (and the export) stayed at C1, whose pin is also the pin at that clone's HEAD, so the local
# comparison of (g) passes; the authority moved main and the review record to C3, which revoked the pin. Only (i) sees it.
gg checkout -q --detach "$C1"; pub "$C3"
shift_now i2 $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/q1/fx-version-post-prod.txt $U/q1/fx-g0-pass-post-prod.txt
GPI2="--gate release-g0 --owner-checks $U/i2/fx-oc-4.4-bootid.txt --reverify $U/i2/fx-reverify-4.5-bootid.txt --version $U/i2/fx-version-post-prod.txt --verdict $U/i2/fx-g0-pass-post-prod.txt --verdict-exit 0"
WANTRE="${SF}stale checkout: checker HEAD $C1 is not the reviewed $C3 " WANTRE2="^ACCEPT pin PASS the pin committed at $C1 " \
  CHKX=$GC case_ i2-production-clone-at-revoked-pin "GATE ACCEPT RELEASE-G0 NO-GO" "authority" $GPI2 --pin-rev $C1
# i3/i3b: an unreviewed tip: main moved to C4, the review record still at C3; from a checkout at the tip and at the record
gg checkout -q main; gg push -q -f "$GB" "$C4:refs/heads/main"
WANTRE="${SF}unreviewed tip: refs/heads/main is at $C4, but the review record refs/tags/afldb-gate-reviewed is at $C3" \
  CHKX=$GC case_ i3-production-unreviewed-tip-checkout-at-tip "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
gg checkout -q --detach "$C3"
WANTRE="${SF}unreviewed tip: refs/heads/main is at $C4, but the review record refs/tags/afldb-gate-reviewed is at $C3" \
  CHKX=$GC case_ i3b-production-unreviewed-tip-checkout-at-record "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
gg checkout -q main; pub
# i4-i6: an unreachable authority, a deleted review record, an authority without the ref
WANTRE="${SF}authority unreachable: git ls-remote exited [0-9]+: " STUB=$(furl "$TD/nonexistent.git") \
  CHKX=$GC case_ i4-production-authority-unreachable "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
git -C "$GB" tag -d afldb-gate-reviewed > /dev/null
WANTRE="${SF}the review record refs/tags/afldb-gate-reviewed is absent on the authority remote" \
  CHKX=$GC case_ i5-production-record-deleted "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
pub; git init -q --bare "$TD/tag-only.git"; gg push -q "$TD/tag-only.git" "refs/tags/afldb-gate-reviewed"
WANTRE="${SF}the authoritative ref refs/heads/main is absent on the authority remote" STUB=$(furl "$TD/tag-only.git") \
  CHKX=$GC case_ i6-production-ref-absent "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
# i7-i9: the bytes being run are not the committed bytes
printf '# a local edit\n' >> "$GC"
WANTRE="${SF}the checker being run is not the checkout's committed bytes: afldb-gate-accept.sh is [0-9a-f]{40}, HEAD $C4 has" \
  CHKX=$GC case_ i7-production-checker-edited-in-work-tree "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
git -C "$GS" checkout -q -- "$RP/accept/afldb-gate-accept.sh"; cmp -s "$CHK" "$GC" || { echo "STOP checker not restored"; exit 2; }
printf '0000000000000000000000000000000000000000000000000000000000000000  extra\n' >> "$GS/$RP/accept/SHA256SUMS"
WANTRE="${SF}the checker being run is not the checkout's committed bytes: SHA256SUMS is [0-9a-f]{40}, HEAD $C4 has" \
  CHKX=$GC case_ i8-production-sha256sums-edited-in-work-tree "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
git -C "$GS" checkout -q -- "$RP/accept/SHA256SUMS"
sed -i -E 's/^[0-9a-f]{64}(  afldb-gate-accept\.sh)$/0000000000000000000000000000000000000000000000000000000000000000\1/' "$GS/$RP/accept/SHA256SUMS"
gg commit -q -a -m 'C5x: SHA256SUMS that does not list the checker'; C5X=$(git -C "$GS" rev-parse HEAD); pub
WANTRE="${SF}the checker being run is not the checkout's committed bytes: SHA256SUMS at HEAD $C5X does not list afldb-gate-accept.sh as " \
  CHKX=$GC case_ i9-production-committed-sums-do-not-list-checker "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
gg reset -q --hard "$C4"; pub
# i10: a lightweight review record is accepted as well (its commit is the record)
gg tag -f afldb-gate-reviewed "$C4"; gg push -q -f "$GB" "+refs/tags/afldb-gate-reviewed:refs/tags/afldb-gate-reviewed"
[ "$(git -C "$GB" cat-file -t refs/tags/afldb-gate-reviewed)" = commit ] || { echo "STOP lightweight tag not published"; exit 2; }
STUBV=$C4 NPASSL=8 CHKX=$GC case_ i10-production-lightweight-record "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
pub
# i11/i11c: (g) when (i) verified: --pin-rev must be the reviewed commit or an ancestor. SIDE (a branch from C0) commits C4's pin
# bytes, so every other pin check passes; C5 (an unrelated commit on C4) is published, so C4 is a strict ancestor.
gg checkout -q -b side "$C0"; mkdir -p "$GS/$RP/offhost"; git -C "$GS" show "$C4:$RP/offhost/QUALIFIED-ENDPOINT" > "$GS/$RP/offhost/QUALIFIED-ENDPOINT"
gg add -A; gg commit -q -m 'SIDE: the same pin, not on the reviewed history'; SIDE=$(git -C "$GS" rev-parse HEAD); gg checkout -q main
printf 'unrelated\n' > "$GS/UNRELATED.txt"; gg add -A; gg commit -q -m 'C5: unrelated'; C5=$(git -C "$GS" rev-parse HEAD); pub
qcopy q5 "$P4" $U/fx-version-post-prod.txt $U/fx-g0-pass-post-prod.txt
shift_now i11 $U/fx-oc-4.4-bootid.txt $U/fx-reverify-4.5-bootid.txt $U/q5/fx-version-post-prod.txt $U/q5/fx-g0-pass-post-prod.txt
GPI11="--gate release-g0 --owner-checks $U/i11/fx-oc-4.4-bootid.txt --reverify $U/i11/fx-reverify-4.5-bootid.txt --version $U/i11/fx-version-post-prod.txt --verdict $U/i11/fx-g0-pass-post-prod.txt --verdict-exit 0"
WANTRE="^ACCEPT pin FAIL --pin-rev $SIDE is not the reviewed commit $C5 or an ancestor of it" \
  CHKX=$GC case_ i11-production-pin-rev-not-on-reviewed-history "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin" $GPI11 --pin-rev $SIDE
STUBV=$C5 NPASSL=9 WANTRE2="^ACCEPT pin PASS the pin committed at $C4 " \
  CHKX=$GC case_ i11c-production-pin-rev-ancestor-of-reviewed "GATE ACCEPT RELEASE-G0 NO-GO" "authority" $GPI11 --pin-rev $C4
# i12: no url.<base>.insteadOf may rewrite the authority remote
git -C "$GS" config "url.file:///nowhere/.insteadOf" "$GAURL"
WANTRE="${SF}authority unreachable: git configuration url\.file:///nowhere/\.insteadof rewrites the authority remote" \
  CHKX=$GC case_ i12-production-insteadof-rewrite "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
git -C "$GS" config --unset "url.file:///nowhere/.insteadOf"
# i13-i16: a rehearsal with --authority-remote (a file:// authority); its GO line carries checker-rev= and authority-record=
NGR="$NGP $OK4 --version $U/fx-version-post-offhost-unqualified.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0"
WANTRE="^ACCEPT authority PASS checker-rev=$C5 ref=refs/heads/main@$C5 record=refs/tags/afldb-gate-reviewed@$C5 remote=$GAURL\$" \
WANTRE2="^GATE ACCEPT REHEARSAL NG-PRE GO transport=rehearsal .* checker-rev=$C5 authority-record=$C5 " \
  CHKX=$GC case_ i13-rehearsal-authority-remote-pass "GATE ACCEPT REHEARSAL NG-PRE GO" "" $NGR --authority-remote "$GAURL"
gg checkout -q --detach "$C4"
WANTRE="^ACCEPT authority FAIL stale checkout: checker HEAD $C4 is not the reviewed $C5 " NOTRE=' checker-rev=' \
  CHKX=$GC case_ i14-rehearsal-authority-remote-stale "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "authority" $NGR --authority-remote "$GAURL"
gg checkout -q main
WANTRE='^ACCEPT authority FAIL authority unreachable: GIT_SSL_NO_VERIFY .set in the environment. would change TLS verification' GIT_SSL_NO_VERIFY=1 \
  CHKX=$GC case_ i15-rehearsal-https-tls-verification-off "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "authority" $NGR --authority-remote https://127.0.0.1:9/afldb.git
# t1-t3 (r11 round 2, F10): git skips TLS verification when GIT_SSL_NO_VERIFY is set at all, even empty; a CA override in the
# environment is refused as well (configuration-level http.sslCAInfo/sslCAPath stay trusted as configured)
WANTRE='^ACCEPT authority FAIL authority unreachable: GIT_SSL_NO_VERIFY .set in the environment. would change TLS verification' GIT_SSL_NO_VERIFY= \
  CHKX=$GC case_ t1-rehearsal-https-ssl-no-verify-empty "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "authority" $NGR --authority-remote https://127.0.0.1:9/afldb.git
WANTRE='^ACCEPT authority FAIL authority unreachable: GIT_SSL_CAINFO .set in the environment. would change TLS verification' GIT_SSL_CAINFO=/nonexistent/ca.pem \
  CHKX=$GC case_ t2-rehearsal-https-cainfo-env "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "authority" $NGR --authority-remote https://127.0.0.1:9/afldb.git
WANTRE='^ACCEPT authority FAIL authority unreachable: GIT_SSL_CAPATH .set in the environment. would change TLS verification' GIT_SSL_CAPATH= \
  CHKX=$GC case_ t3-rehearsal-https-capath-env-empty "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "authority" $NGR --authority-remote https://127.0.0.1:9/afldb.git
gg push -q -f "$GB" "$C5:refs/heads/rehearsal-main" "$C5:refs/tags/rehearsal-reviewed"
WANTRE="^ACCEPT authority PASS checker-rev=$C5 ref=refs/heads/rehearsal-main@$C5 record=refs/tags/rehearsal-reviewed@$C5 " \
  CHKX=$GC case_ i16-rehearsal-ref-and-record-overrides "GATE ACCEPT REHEARSAL NG-PRE GO" "" $NGR --authority-remote "$GAURL" --authority-ref refs/heads/rehearsal-main --authority-record refs/tags/rehearsal-reviewed
# i17: a checker copy outside any git work tree; i18: a fresh clone of the authority at the record (the owner's normal case);
# i19: a clone one unpublished local commit ahead of the record
mkdir -p "$TD/loose"; cp "$GC" "$GS/$RP/accept/SHA256SUMS" "$TD/loose/"
WANTRE="${SF}the checker being run is not in a git work tree with a commit checked out" \
  WANTRE2="^ACCEPT wrapper FAIL this clone's HEAD has no .*/verify/SHA256SUMS" \
  CHKX=$TD/loose/afldb-gate-accept.sh case_ i17-production-checker-outside-a-work-tree "GATE ACCEPT NG-PRE NO-GO" "authority,wrapper" $NGI   # r12: + wrapper
git clone -q "$GB" "$TD/fresh" 2> /dev/null && git -C "$TD/fresh" checkout -q --detach refs/tags/afldb-gate-reviewed || { echo "STOP fresh clone"; exit 2; }
STUBV=$C5 NPASSL=8 CHKX=$TD/fresh/$RP/accept/afldb-gate-accept.sh case_ i18-production-fresh-clone-at-record "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
printf 'local\n' > "$GS/LOCAL.txt"; gg add -A; gg commit -q -m 'C6: local, unpublished'; C6=$(git -C "$GS" rev-parse HEAD)
WANTRE="${SF}stale checkout: checker HEAD $C6 is not the reviewed $C5 " \
  CHKX=$GC case_ i19-production-clone-ahead-of-record "GATE ACCEPT NG-PRE NO-GO" "authority" $NGI
gg reset -q --hard "$C5"
# w1/w1c/w2 (r11 round 2, F1; the independent reviewer's run): W supersedes the wrapper at the reviewed head with the pin file
# unchanged; the clone is at W, the export and --pin-rev still at C5. The pin checks all pass; only the packet tree differs.
printf '# r11 round 2: wrapper superseded at W\n' >> "$GS/$R7V/afldb-verify-call.sh"
(cd "$GS/$R7V" && bash build-sums.sh > /dev/null && bash build-sums.sh --check > /dev/null) || { echo "STOP W build-sums"; exit 2; }   # r12: a real supersession
gg commit -q -a -m 'W: wrapper superseded (packet SHA256SUMS regenerated), pin unchanged'
W=$(git -C "$GS" rev-parse HEAD); pub; WPW=$(sha256sum < "$GS/$R7V/SHA256SUMS" | cut -c1-64)
[ "$WPW" != "$WPX" ] || { echo "STOP W's packet digest equals WPX"; exit 2; }
echo "[r12] W $W: wrapper packet digest WPW=$WPW (C5's, in the inputs: WPX=$WPX)" | tee -a "$EV/summary.txt"
wstamp() { # dir file...: copies under $U/dir with wrapper-packet=WPX replaced by WPW (the same transcripts, made by W's wrapper)
  local d=$U/$1 f; shift; mkdir -p "$d"; for f in "$@"; do sed "s/ wrapper-packet=$WPX / wrapper-packet=$WPW /" "$f" > "$d/$(basename "$f")"; done; }
wconf() { # dir: a confirm made now by W's wrapper (the production template, stamped WPW)
  mkconf "$U/$1/cf.txt" "$U/fx-version-post-prod.txt" "$(date -u +%FT%TZ)"; sed -i "s/ wrapper-packet=$WPX / wrapper-packet=$WPW /" "$U/$1/cf.txt"; }
WREJ="^ACCEPT wrapper FAIL not the reviewed packet at HEAD ${WPW:0:12}: 4.6 ran ${WPX:0:12}, the gate call ${WPX:0:12}, the confirm ${WPX:0:12}; "
WREJI="^INFO wrapper: reviewed packet at HEAD $WPW; 4.6 $WPX; gate call $WPX; confirm $WPX; --wrapper-packet $WPW\$"
WANTRE="^ACCEPT pin FAIL the wrapper packet .R7/verify at --pin-rev $C5 \(tree [0-9a-f]{12}\) is not the reviewed one at HEAD \(tree [0-9a-f]{12}\)" \
WANTRE2="^INFO pin: wrapper packet .R7/verify tree at --pin-rev $C5 [0-9a-f]{40}, at HEAD $W [0-9a-f]{40}\$" \
  CHKX=$GC case_ w1-production-wrapper-superseded-old-pin-rev "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin,wrapper" $GPI11 --pin-rev $C5 --wrapper-packet $WPW
# r12: w1c is Astra's W1c (the C5 wrapper's inputs, declared as W). r11 expected "authority" (every other part PASS); r12: wrapper FAILS
WANTRE="$WREJ" WANTRE2="$WREJI" CHKX=$GC case_ w1c-production-wrapper-superseded-pin-rev-W "GATE ACCEPT RELEASE-G0 NO-GO" "authority,wrapper" $GPI11 --pin-rev $W --wrapper-packet $WPW
# r12 w3: the positive control, the same inputs made by W's wrapper: only the stub stands between them and GO
wstamp w3 $U/i11/*.txt; wconf w3; GPW3=${GPI11//$U\/i11\//$U/w3/}
STUBV=$W NPASSL=9 CHKX=$GC case_ w3-production-inputs-of-W-pin-rev-W "GATE ACCEPT RELEASE-G0 NO-GO" "authority" $GPW3 --pin-rev $W --wrapper-packet $WPW --confirm $U/w3/cf.txt
# r12 w4/w5: the same substitution for NG-PRE, which has no tree comparison: (j) alone refuses it; W's own inputs pass
WANTRE="$WREJ" WANTRE2="$WREJI" CHKX=$GC case_ w4-production-ng-pre-inputs-of-C5-at-W "GATE ACCEPT NG-PRE NO-GO" "authority,wrapper" $NGI --wrapper-packet $WPW
wstamp w5 $U/i/*.txt; wconf w5; NGW5=${NGI//$U\/i\//$U/w5/}
STUBV=$W NPASSL=8 CHKX=$GC case_ w5-production-ng-pre-inputs-of-W "GATE ACCEPT NG-PRE NO-GO" "authority" $NGW5 --wrapper-packet $WPW --confirm $U/w5/cf.txt
git -C "$GS" rm -q -r "$R7V"; gg commit -q -m 'WX: no wrapper packet'; WX=$(git -C "$GS" rev-parse HEAD); pub
WANTRE="^ACCEPT pin FAIL the wrapper packet .R7/verify at --pin-rev $W \(tree [0-9a-f]{12}\) is not the reviewed one at HEAD \(tree absent\)" \
  WANTRE2="^ACCEPT wrapper FAIL this clone's HEAD has no .*/verify/SHA256SUMS" \
  CHKX=$GC case_ w2-production-head-without-wrapper-packet "GATE ACCEPT RELEASE-G0 NO-GO" "authority,pin,wrapper" $GPI11 --pin-rev $W
gg reset -q --hard "$W"; pub
# x1-x10 (r12, F1): part (j) in the r11 rehearsal setting (the real checker, this clone, WPX at HEAD) and in production (GS at W)
mkdir -p "$U/x"; OTH=$(printf 'r12 other packet\n' | sha256sum | cut -c1-64)
sed -E 's/ wrapper-packet=[0-9a-f]{64} / /' "$U/fx-version-post.txt" > "$U/x/version-no-wp.txt"
sed "s/ wrapper-packet=$WPX / wrapper-packet=$OTH /" "$U/fx-g0-pass-post.txt" > "$U/x/g0-other-wp.txt"
{ sed '$d' "$U/fx-g0-pass-post.txt"; echo "[relayed, neutralised] note wrapper-packet=$WPX"; tail -n 1 "$U/fx-g0-pass-post.txt"; } > "$U/x/g0-dup-wp.txt"
mkconf "$U/x/confirm-other-wp.txt" "$U/fx-version-post.txt" 2026-11-28T05:40:00Z; sed -i "s/ wrapper-packet=$WPX / wrapper-packet=$OTH /" "$U/x/confirm-other-wp.txt"
sed -E 's/ wrapper-packet=[0-9a-f]{64} / /' "$U/fx-version-post-offhost-unqualified.txt" > "$U/x/version-unq-no-wp.txt"
sed "s/ wrapper-packet=$WPX / wrapper-packet=$OTH /" "$U/fx-a2-pass-post.txt" > "$U/x/a2-other-wp.txt"
for x in version-no-wp g0-other-wp g0-dup-wp confirm-other-wp version-unq-no-wp a2-other-wp; do [ -s "$U/x/$x.txt" ] || { echo "STOP x input $x"; exit 2; }; done
P1="--rehearsal $N5 --gate release-g0 $OK4"; XN="^ACCEPT wrapper FAIL need one wrapper header per input with mode, transport=rehearsal and wrapper-packet= on that one line \(token once\): "   # r13 wording
X12=${WPX:0:12}; O12=${OTH:0:12}
WANTRE="${XN}4.6 \[none\], verdict \[$X12\], confirm \[$X12\]" case_ x1-rehearsal-g0-version-without-wrapper-packet "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/x/version-no-wp.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
WANTRE="^ACCEPT wrapper FAIL not the reviewed packet at HEAD $X12: 4.6 ran $X12, the gate call $O12, the confirm $X12; " WANTRE2="^INFO wrapper: reviewed packet at HEAD $WPX; 4.6 $WPX; gate call $OTH; confirm $WPX; --wrapper-packet none$" case_ x2-rehearsal-g0-verdict-other-wrapper-packet "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/fx-version-post.txt --verdict $U/x/g0-other-wp.txt --verdict-exit 0
WANTRE="^ACCEPT wrapper FAIL not the reviewed packet at HEAD $X12: 4.6 ran $X12, the gate call $X12, the confirm $O12; " case_ x3-rehearsal-g0-confirm-other-wrapper-packet "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0 --confirm $U/x/confirm-other-wp.txt
WANTRE="${XN}4.6 \[$X12\], verdict \[none\], confirm \[$X12\]" case_ x4-rehearsal-g0-verdict-wrapper-packet-twice "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/fx-version-post.txt --verdict $U/x/g0-dup-wp.txt --verdict-exit 0
WANTRE="${XN}4.6 \[none\], verdict \[$X12\], confirm \[$X12\]" case_ x5-rehearsal-ng-pre-version-without-wrapper-packet "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "wrapper" --rehearsal $N5 --gate ng-pre $OK4 --version $U/x/version-unq-no-wp.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
WANTRE="^ACCEPT wrapper FAIL not the reviewed packet at HEAD $X12: 4.6 ran $X12, the gate call $O12, the confirm $X12; " case_ x6-rehearsal-ng-pre-verdict-other-wrapper-packet "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "wrapper" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post-offhost-unqualified.txt --verdict $U/x/a2-other-wp.txt --verdict-exit 0
WANTRE="^ACCEPT wrapper FAIL pin table and HEAD disagree: --wrapper-packet $O12, reviewed packet at HEAD $WPX " case_ x7-rehearsal-wrapper-packet-flag-mismatch "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0 --wrapper-packet $OTH
WANTRE="^ACCEPT wrapper PASS .* = --wrapper-packet$" WANTRE2="^GATE ACCEPT REHEARSAL RELEASE-G0 GO .* wrapper-packet=$WPX " case_ x8-rehearsal-wrapper-packet-flag-match "GATE ACCEPT REHEARSAL RELEASE-G0 GO" "" $P1 --version $U/fx-version-post.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0 --wrapper-packet $WPX
wconf w5   # a fresh confirm by W's wrapper for x9/x10
WANTRE="^ACCEPT wrapper FAIL --wrapper-packet <P_VERIFY of the reviewed pin table> is required \(the reviewed packet at HEAD is $WPW\)" NOWP=1 CHKX=$GC case_ x9-production-without-wrapper-packet-flag "GATE ACCEPT NG-PRE NO-GO" "authority,wrapper" $NGW5 --confirm $U/w5/cf.txt
WANTRE="^ACCEPT wrapper FAIL pin table and HEAD disagree: --wrapper-packet $X12, reviewed packet at HEAD $WPW " CHKX=$GC case_ x10-production-wrapper-packet-flag-of-C5 "GATE ACCEPT NG-PRE NO-GO" "authority,wrapper" $NGW5 --wrapper-packet $WPX --confirm $U/w5/cf.txt
case_ x11-usage-malformed-wrapper-packet USAGE "" $NGR --wrapper-packet xyz
# m1-m5 (r13, Astra F-02): a mixed saved record. hdr FILE: its wrapper header line; nowp: that header without wrapper-packet=
hdr() { grep -m 1 -E '^== afldb-verify-call ' "$1"; }
nowp() { sed -E '/^== afldb-verify-call /s/ wrapper-packet=[0-9a-f]{64} / /' "$1"; }
mix() { # out base other: base with its header's packet removed, and other's header (the reviewed packet) inserted as line 2
  { nowp "$2" | sed -n 1p; hdr "$3"; nowp "$2" | sed 1d; } > "$1"; }
mkdir -p "$U/m"
mix "$U/m/g0-mixed.txt" "$U/fx-g0-pass-post.txt" "$U/fx-version-post.txt"
mix "$U/m/a2-mixed.txt" "$U/fx-a2-pass-post.txt" "$U/fx-version-post-offhost-unqualified.txt"
mix "$U/m/version-mixed.txt" "$U/fx-version-post.txt" "$U/fx-g0-pass-post.txt"
mix "$U/m/version-unq-mixed.txt" "$U/fx-version-post-offhost-unqualified.txt" "$U/fx-a2-pass-post.txt"
{ sed -n 1p "$U/x/g0-other-wp.txt"; hdr "$U/fx-version-post.txt"; sed 1d "$U/x/g0-other-wp.txt"; } > "$U/m/g0-stale-plus-reviewed.txt"
for x in g0-mixed a2-mixed version-mixed version-unq-mixed g0-stale-plus-reviewed; do
  [ "$(grep -c '^== afldb-verify-call ' "$U/m/$x.txt")" = 2 ] || { echo "STOP m input $x: not two wrapper headers"; exit 2; }; done
for x in g0-mixed a2-mixed version-mixed version-unq-mixed; do
  [ "$(grep -o 'wrapper-packet=' "$U/m/$x.txt" | wc -l)" = 1 ] || { echo "STOP m input $x: token not once"; exit 2; }; done
L1=$(sed -n 1p "$U/m/g0-mixed.txt"); [[ $L1 == *" mode=g0 transport=rehearsal "* && $L1 != *wrapper-packet=* ]] || { echo "STOP m1 header"; exit 2; }
echo "[r13] mixed records: the validated header has no packet; the other call's header carries $WPX (token once)" | tee -a "$EV/summary.txt"
WANTRE="${XN}4.6 \[$X12\], verdict \[none\], confirm \[$X12\]" WANTRE2='^ACCEPT verdict PASS ' \
  case_ m1-rehearsal-g0-verdict-mixed-headers "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/fx-version-post.txt --verdict $U/m/g0-mixed.txt --verdict-exit 0
WANTRE="${XN}4.6 \[$X12\], verdict \[none\], confirm \[$X12\]" WANTRE2='^ACCEPT verdict PASS ' \
  case_ m2-rehearsal-ng-pre-verdict-mixed-headers "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "wrapper" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post-offhost-unqualified.txt --verdict $U/m/a2-mixed.txt --verdict-exit 0
WANTRE="${XN}4.6 \[none\], verdict \[$X12\], confirm \[$X12\]" WANTRE2='^ACCEPT version PASS ' \
  case_ m3-rehearsal-g0-version-mixed-headers "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/m/version-mixed.txt --verdict $U/fx-g0-pass-post.txt --verdict-exit 0
WANTRE="${XN}4.6 \[none\], verdict \[$X12\], confirm \[$X12\]" WANTRE2='^ACCEPT version PASS ' \
  case_ m4-rehearsal-ng-pre-version-mixed-headers "GATE ACCEPT REHEARSAL NG-PRE NO-GO" "wrapper" --rehearsal $N5 --gate ng-pre $OK4 --version $U/m/version-unq-mixed.txt --verdict $U/fx-a2-pass-post.txt --verdict-exit 0
WANTRE="${XN}4.6 \[$X12\], verdict \[none\], confirm \[$X12\]" \
  case_ m5-rehearsal-g0-stale-header-plus-reviewed "GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO" "wrapper" $P1 --version $U/fx-version-post.txt --verdict $U/m/g0-stale-plus-reviewed.txt --verdict-exit 0
# the r12 control: the r12 checker blob, next to the checker so that its own clone (HEAD's packet) is the same; removed on exit
C12=$(dirname "$CHK")/.r13-control-r12-checker.sh
git -C "$R" show 75f65a21a9bb5d8f2c5593240d7d58bd8b3690a5:./review-fixes-r9-20261128/accept/afldb-gate-accept.sh > "$C12" \
  && [ "$(sha256sum < "$C12" | cut -c1-64)" = 6375d0fc4059570015f8e3900af1cc9b5cc04b8df5f32350da1d97a6a2874fb4 ] || { rm -f "$C12"; echo "STOP r12 checker blob"; exit 2; }
trap 'rm -rf "$EV/$U" "$TD" "$C12"' EXIT
WANTRE="^ACCEPT wrapper PASS 4.6, the gate call and the confirm each ran wrapper packet $WPX" CHKX=$C12 \
  case_ m1r12-r12-checker-accepts-mixed-g0 "GATE ACCEPT REHEARSAL RELEASE-G0 GO" "" $P1 --version $U/fx-version-post.txt --verdict $U/m/g0-mixed.txt --verdict-exit 0
WANTRE="^ACCEPT wrapper PASS 4.6, the gate call and the confirm each ran wrapper packet $WPX" CHKX=$C12 \
  case_ m2r12-r12-checker-accepts-mixed-a2 "GATE ACCEPT REHEARSAL NG-PRE GO" "" --rehearsal $N5 --gate ng-pre $OK4 --version $U/fx-version-post-offhost-unqualified.txt --verdict $U/m/a2-mixed.txt --verdict-exit 0
rm -f "$C12"
# u1-u7: the three authority flags are rehearsal-only, and validated
case_ u1-production-authority-remote USAGE "" $NGI --authority-remote "$GAURL"
case_ u2-production-authority-ref USAGE "" $NGI --authority-ref refs/heads/main
case_ u3-production-authority-record USAGE "" $NGI --authority-record refs/tags/afldb-gate-reviewed
case_ u4-rehearsal-authority-ref-without-remote USAGE "" $NGR --authority-ref refs/heads/main
case_ u5-rehearsal-ssh-remote USAGE "" $NGR --authority-remote ssh://git@example.invalid/afldb.git
case_ u6-rehearsal-ext-remote USAGE "" $NGR --authority-remote 'ext::sh -c touch% /tmp/x'
case_ u7-rehearsal-record-with-dotdot USAGE "" $NGR --authority-remote "$GAURL" --authority-record refs/tags/../heads/main
# s1: the stub set but empty is still the stub (never GO); s2: the stub is ignored in a rehearsal (no authority, unchanged result)
wconf w5   # r12: GS is at W here; W's inputs (NGW5) and a fresh confirm, so that only the empty stub decides
WANTRE="${SF}authority unreachable: the remote is not a file:// or https:// URL" STUB= \
  CHKX=$GC case_ s1-production-empty-stub "GATE ACCEPT NG-PRE NO-GO" "authority" $NGW5 --wrapper-packet $WPW --confirm $U/w5/cf.txt
WANTRE='^INFO authority: AFLDB_ACCEPT_AUTHORITY_STUB is ignored in a rehearsal' NOTRE='^ACCEPT authority ' RSTUB=$GAURL \
  case_ s2-rehearsal-ignores-stub "GATE ACCEPT REHEARSAL NG-PRE GO" "" $NGR
echo "GATE ACCEPT TESTS RESULT $([ $NFAIL = 0 ] && echo PASS || echo FAIL) cases=$((NPASS + NFAIL)) pass=$NPASS fail=$NFAIL checker-sha256=$(sha256sum < "$CHK" | cut -c1-64)" | tee -a "$EV/summary.txt"
[ $NFAIL = 0 ]
