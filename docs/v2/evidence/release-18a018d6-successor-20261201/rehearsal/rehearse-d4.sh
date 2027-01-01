#!/usr/bin/env bash
# D4 RELEASE REHEARSAL (1 Dec 2026; PREPARED, NOT RUN): streamanator (DEV host), as arm, ONE ssh connection, disposable workspace under
# /mnt/ssd, cleaned on exit. Refuses on afldb-prod. Never contacts production or beta.afldb.com. Never sudo, never docker.
# SOURCE: docs/v2/evidence/release-17822b29-20261124/rehearsal/rehearse.sh (205 lines, sections A-K). Adapted to the D4 successor
# packet (CAND 18a018d6): it runs the ELEVEN successor members of docs/v2/evidence/release-18a018d6-successor-20261201/scripts/ from a
# CLEAN EXPORT (STAGE = `git archive` of the revision under test; the members are verified against scripts/SHA256SUMS first) against
#   * a disposable bare "origin" from a bundle (refs/heads/main = BASE dbbfc524, the PREP tip) and a checkout reset to OLD 17822b29
#     (the recorded production state after the 24 Nov P2, SITTING-20261124.md:198) for P2's real fast-forward to exactly CAND, and a
#     second checkout reset to SERVE 7d92042f;
#   * a sandbox release root with the REAL supervisor blobs of c8d4202a (PREV), 7d92042f (SERVE) and 18a018d6 (NEW), plus a stale
#     17822b29 decoy, over the stub standalone server of the 17822b29 rehearsal, MANIFEST/release.json made by CAND's own hashing;
#     promote and rollback by CAND's REAL deploy/release.mjs (--root, --pid, --skip-host-gate);
#   * a systemd USER unit of the production shape (base unit WorkingDirectory = the checkout, drop-in release-route.conf =
#     <root>/current, relative ExecStart, EnvironmentFile = the checkout .env).
# Usage: bash rehearse-d4.sh <STAGE> <bundle> <node_modules dir whose package-lock.json sha256 = 984b4422 (production's lock after P2; CAND-M's own lock is b00efd0c)> <BASE = the tested commit T, 40 hex; CAND-M re-pin>
#   (rehearse-d4-run.sh lays STAGE out as <dir>/stage with the bundle beside it; the host side removes <dir> at exit when <dir> is
#    /mnt/ssd/afldb-d4-stage.XXXXXX)
# CHANGES against the source (each reasoned in the report that accompanies this file):
#   1. Roles/ids: CAND 18a018d6, BASE dbbfc524 (origin main), OLD 17822b29 (stale; start state), SERVE 7d92042f, TESTED 69538980;
#      sandbox NEW = 18a018d6c086-R1D4rehearsal00000000a, decoy 17822b29e6de-R1D4decoy000000000a; unit afldb-d4-reh, port 3272.
#   2. New section 0 (packet pin: sha256sum -c --strict SHA256SUMS, manifest digest printed, package-lock pin of the node_modules).
#   3. Section A: the host guards take the r12 HOLD_ID argument where the script does; each guard run must exit EXACTLY 2 with the
#      exact refusal line (the source accepted any non-zero exit with a STOP); lease-block identity; no G0 tests (r1-g0-dump.sh is
#      not in this packet).
#   4. New section A2 (run after B, which builds the clone it needs): the EXACT lines (NEW_ID patterns, P1 start-HEAD set, P3
#      TC_EVIDENCE literal and guard, P3/P4 HEAD check) are cut out of the scripts and evaluated, refusing to pass on an empty
#      extraction (the source's gate_pre technique).
#   5. Section E: N6, N7, TESTED, second checkout and the fast-forward to exactly CAND (never BASE).
#   6. Section F: promote refusals under --not-after (past) and --access-hold (no hold) before the real promote.
#   7. New section P4: p4_cutoff / p4_before_cutoff, the FIXTURE-NOT-APPROVED mutation vs the manifest, host-gate enforcement lines.
#   8. Section K (R6 amendment gates) dropped: R6 is NO-GO and is not amended for 18a018d6 (a NOTE line says so).
# D4 AMENDED (2 Dec 2026; the owner amended D4: CAND a21eeb05 = 18a018d6 plus the test typings fix; PREP = origin main 1175f212):
#   9. Roles: CAND a21eeb05 (sandbox NEW a21eeb05c18f-R1D4rehearsal00000000a), BASE is now PREP 1175f212 (origin main), SUPC 18a018d6
#  10. A2: the textual P1/P3/P4 HEAD lines are gone from the scripts (they call the shared checks block), so those extractions are
#      replaced by section A3 (the functions themselves, run against real checkouts, plus static call-order checks of each main);
#      TC_EVIDENCE now names CAND (the PENDING guard line is still evaluated).
#  11. New A3: r1_clean / r1_at_cand / r1_start_checkout (incl. a FAILED git status with empty stdout), r1_sitting_date,
#      r1_service_state (real user units: active, restarted, stopped), r1_bind_tools (drift, missing CAND, pin mismatch), block identity.
#  12. S9 and the browser: the new required-argument interface; the withdrawn seams, reuse of an evidence directory and
#      --print-config are refused or inert with NO network (a curl shim records any call).
#  13. Section H: the rollback runs through r1_bind_tools' verified copy while the checkout has DRIFTED (its working-tree release.mjs
#      replaced by a stub); the revalidation after it runs from that copy too.
#  14. New sections N (r1-next-morning.sh fixtures) and R (r1-ready.sh on the shipped bytes and on a FIXTURE-NOT-APPROVED copy).
#  15. ASTRA R1 (2 Dec 2026), the tests of the four Astra r1 script changes (every fixture date, window and approval lives only in the
#      private workspace $W, labelled FIXTURE-NOT-APPROVED or DEV FIXTURE; nothing dated or approved is written into the repository):
#      N (MED 2): r1-next-morning.sh now runs from a private copy NFX beside a copy of r1-p2-ff.sh whose ONLY changed line is its
#         SITTING_DATE literal (re-dated per cycle, the one-line diff asserted). New: the SHIPPED bytes' preserve refuses (exit 2, PENDING,
#         nothing moved); preserve of any other date refuses; classify and close take exactly the derived next calendar date (exit 2,
#         "nothing was classified" / "nothing was moved", files untouched, no archive made); classify PASS now needs one real-shaped
#         OWNER VERDICT G0 PASS line with one date= equal to the derived date and g0a-at= equal to the GO's verdict-at= (WRONG-DATE,
#         missing/ambiguous date=, two verdict lines, g0a-at mismatch and a non-PASS or non-production verdict are refused); close
#         archives to ...-morning-<derived date>; a month-end cycle (2026-12-31 -> 2027-01-01).
#      R (MED 3): r1-ready.sh input 4 requires the WHOLE normalised approval file to be ONE RUNBOOK section 6 statement (after the
#         review of 576b0ba2: the surrounding-prose word list is gone; after the review of e284bb78: a regular plain-ASCII file, only
#         whitespace normalised, case-sensitive whatever BASHOPTS says; CRLF passes; backticks, NUL, BOM, NBSP and a symlink STOP). The fixture approval is the staged RUNBOOK's own section 6 template
#         block with its placeholders filled and nothing else (the canonical form), and the fixture clone holds the verify packet it
#         names. Positive controls (canonical; one line; surrounding whitespace), the owner's NEGATIVE CONTROL (the old six-substring
#         test passes a partially filled template; r1-ready.sh STOPs on it), the canonical statement followed by "Decision: declined."
#         and preceded by unrelated prose (both STOP), a heading, one negative per field, two statements, scattered fields, conflicting
#         or negating text around the statement, PENDING, a reworded sentence, the pin controls, no verify packet, no approval.
#      RH (R2-012b): the shipped rawhead_run at library level against a dedicated loopback stub that fails one check: a failing baseline
#         writes no baseline (only <path>.FAILED-<time>.json) and never touches an existing one; check mode refuses a pass:false
#         baseline; a passing baseline after a failure is written (and is never overwritten).
#      O: P4 main calls r1_sitting_date "${CUTOFF_LOCAL%% *}" after the 30-minute check and before r1_at_cand and the lease.
#  16. DATED PACKET (2 Dec 2026): BASE = origin main = d28d7160 (the merge of PR #7, standing in for the reviewed main); P2 given the previous
#      main 1175f212 as PREP STOPs on its unchanged drift check (section E). PREP is read on the day by RUNBOOK section 0a (printed-check.sh).
#  17. DATED PACKET, LITERAL-AGNOSTIC (2 Dec 2026): section 0 reads the shipped SITTING_DATE (P1, P2, P3, rawhead), CUTOFF_LOCAL and RESTART_BY_LOCAL
#      from the staged bytes and the run takes one of two branches. PENDING (all six literals PENDING): every earlier assertion, unchanged. DATED
#      (SITTING_DATE one real date SL, CUTOFF_LOCAL 'SL HH:MM', RESTART_BY_LOCAL 'SL HH:MM', RB - CU = 5 minutes; the rehearsal day must not be SL;
#      the times are read from the shipped literals, never assumed: delta review D-001, 2 Dec evening window 22:00/22:05):
#      the PENDING-literal assertions are replaced by the dated ones (A3: the shipped sitting date on the real clock STOPs, and under the fake clock
#      passes at SL 00:00:00.000 / 10:45 / 23:59:59.999 and STOPs at SL-1 and SL+1 including the midnight edges; P4: the shipped literals read as real
#      epochs 300 s apart and the cutoff check PERMITS CU - 1 ms and CU, REFUSES CU + 1 ms and CU + 60 s; N: the SHIPPED r1-next-morning.sh
#      beside the SHIPPED dated p2 preserves SL only and classifies/closes only the derived SL+1; R: r1-ready.sh on the dated shipped bytes). Fixture
#      dates (FIXD, SDT2, ND2, SDX) are moved off SL when they would collide. The FAKE CLOCK is a PATH-first `date` SHIM written by section 0 and used
#      only through atclock (no libfaketime on DEV): called without -d/--date/-r/-f/-s it runs `/usr/bin/date -d "@<FAKE_NOW_MS>" <same args>`, else it
#      execs the real date. A control call proves it effective and proves the same call reads the real clock without it. No shipped script is modified.
#  18. CAND5 RE-PIN (8 Dec 2026; owner decision D-R1): CAND 24a21815 (sandbox NEW 24a21815706d-R1D4rehearsal00000000a); BASE = origin main
#      9b4931dd (standing in for the reviewed main; it descends from CAND); PCAND a21eeb05 (the superseded D4 amended CAND) and DEV5 0fed73d1
#      are refused start states and a21eeb05c18f- a refused release-id prefix; the stale PREP is the previous main d28d7160; fifteen staged
#      entries (the new member r1-m119-migrate.sh: guards, call order, lease functions; the CAND5 migration 119 state block identical in it and
#      P4; P4 checks the 119 state after the lease and before the host gate); the rollback passes --ledger-head 119 with --accept-schema-ahead
#      and is refused without it (the fixture 7d92042f release records head 118); P3 TC_EVIDENCE names the 8 Dec run (cand5-check.out); the
#      approval template ends 'including migration 119_draftguru_gate_app_read.sql. Production release only; R6, the reboot and the 383/384
#      data steps are not approved.' and the a21eeb05-era sentence is refused; the fixture dates r1-m119-migrate.sh too. The real-database
#      rehearsal of row 5a (the migration itself) is rehearsal/m119/, not this script.
#  19. CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b): CAND 3439bb3f (the merge of PR #94; sandbox NEW 3439bb3f3c5e-R1D4rehearsal00000000a). BASE (the stand-in
#      for the reviewed main, origin main of the disposable bare origin) is the TESTED COMMIT <T> ITSELF, passed as the 4TH ARGUMENT by rehearse-d4-run.sh (a
#      literal cannot name its own commit): <T> contains the re-pinned packet, so SHA256SUMS at BASE is the staged manifest (asserted in section B), and it descends
#      from CAND-M (asserted). The superseded CAND5 24a21815 is a bundle ref (d4-cand5) and a refused start state and release-id prefix; DEV5 and TREE_APP_DEV are
#      gone from P2 (TREE_APP_CAND is a self-pin). P2: the five-line class change (A 119 migration; M package.json, package-lock.json, next.config.ts and the route
#      drop-in) is accepted and a sixth path, a missing one, one altered pinned blob and a non-comment drop-in change are refused (section E2, on a fixture commit
#      with a copy of r1-p2-ff.sh that differs only by its CAND, DELTA and DELTA_EXEC pins, asserted by diff). P1: the .env AFLDB_SITE_DESIGN line and the serving
#      release.json migrationHead 118 are cut out of the script and evaluated against fixtures (section E3; the whole-script run needs afldb-prod). P3: the site
#      design input check (npx tsx resolve-site-design.ts --check) is extracted and evaluated against a PATH stub (E3). P3b: release_contract is the shipped
#      function on hand-made release.json files (E4; make-release.mjs, a 17822b29 helper, writes no siteDesign or migrationLedger). Rollback links: the shipped block is
#      extracted and run with the real release.mjs of CAND on sandbox roots (H2): the restart instruction BEFORE ROLLBACK LEDGER CHECK FAIL (exit 3) for a target without
#      migrationHead and for a missing --ledger-head, PASS and the D-R5 line on the accepted-ahead path. node_modules is the 17822b29 rehearsals' tree (lock 984b4422,
#      production's lock after P2); CAND-M's lock is b00efd0c with the same 553 package entries apart from the root engines (checked with node in section B).
#  15. c1226 (26 Dec 2026): the fixture-manifest test counts the fifteenth member (r1-reboot-check.sh, C8 r3/r4); section R's fixture clones descend from BASE and hold its real
#      migrations, because row 0 input 8 (refs, C8 r1) needs CAND as an ancestor, and three refs cases are new. Found by the first run since C8: 478 passed, 60 failed.
set -uo pipefail; export LC_ALL=C
STAGE=${1:?STAGE}; BUNDLE=${2:?bundle}; NM=${3:?node_modules}; BASE=${4:?BASE (the tested commit T, 40 hex)}
[[ $BASE =~ ^[0-9a-f]{40}$ ]] || { echo "STOP BASE (argument 4) must be a 40-hex commit id"; exit 2; }
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED: rehearsal never runs on production"; exit 2; }
{ [ "$(id -un)" = arm ] && [ "$(id -u)" != 0 ]; } || { echo "REFUSED: the rehearsal runs as the non-root user arm (its host-gate evidence needs a non-root caller)"; exit 2; }
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH; NODE=/home/arm/.nvm/versions/node/v22.23.2/bin/node
SUCC=$STAGE/docs/v2/evidence/release-18a018d6-successor-20261201; S=$SUCC/scripts
H=$STAGE/docs/v2/evidence/release-17822b29-20261124/rehearsal   # stub-server.cjs and make-release.mjs (unchanged helper bytes)
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; CAND5=24a21815706dbff29991bb2bdd32cab253f498db; OLD=17822b29e6de2b6248cd7ada4221800fd81e0003   # BASE (= T, argument 4) = PREP (origin main)
SUPC=18a018d6c0862f4bf4c24e3f352ece3607bfff65; MERGE1=dbbfc524f1c6436d58d902229042a0b72a977972   # the superseded CAND and the 1 Dec main
PCAND=a21eeb05c18f9885bb7fc7605e056a92201f23de; DEV5=0fed73d17e1283675751c162d1f31ee872113543   # CAND5 re-pin: the superseded 2 Dec CAND and the commit DEV serves
SERVE=7d92042fd11010eaa20966e2f49ae7a93e286568; TESTED=6953898083f184e9624996dc97b74884e5262250; PREVC=c8d4202a4cb3cf0ccdd1cad01e1227a1610c2d76
CAND_RELEASE_BLOB=f5518391a825a7a882cdece3e772c9aa634e8cd0; OLD_RELEASE_BLOB=a0c82aa2cd8b6aacb0a194cfeceb98e5ce7178ed
SERVE_ID=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; SERVE_B=XWruOm_9nLCSMY8nGPqYU; PREV_ID=c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC; PREV_B=aATnIlFOIQjq2z5oDdoHC
NEWB=R1D4rehearsal00000000a; NEW=3439bb3f3c5e-$NEWB; DECOYB=R1D4decoy000000000a; DECOY=17822b29e6de-$DECOYB
SUP_OLD=d82f24c48e2bc310857826e8fecc2e5ad90381ec3267c0d1ddba5ae19a822865; SUP_NEW=4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17
LOCK_SHA=984b44221f8f72560c7b58f1f8642427cc6ece03d30623a7e2e45d1df23d8e86   # the node_modules tree's lock: production's after P2 (= CAND5's, SERVE's)
CAND_LOCK_SHA=b00efd0cd7ad6abd513016c5f8527a8ac41473ce487ce7fbd713c616939d702d   # CAND-M's package-lock.json (root engines only differs)
HOLD=0123456789abcdef; INV=0123456789abcdef0123456789abcdef
UNIT=afldb-d4-reh; UD=$HOME/.config/systemd/user; PORT=3272; SC="systemctl --user"
SD=$(cd "$(dirname "$STAGE")" 2>/dev/null && pwd); UNIT_MINE=0; DONE=0; P=0; F=0; SK=0
W=$(mktemp -d /mnt/ssd/afldb-d4-rehearsal.XXXXXX) || { echo "STOP cannot make the workspace"; exit 1; }
ROOT=$W/afldb-releases; CHK=$W/chk
cleanup() {
  trap - EXIT; set +e
  [ -z "${RHPID:-}" ] || kill "$RHPID" 2>/dev/null   # section RH's dedicated loopback stub, if an abort left it running
  if [ "$UNIT_MINE" = 1 ]; then systemctl --user stop "$UNIT" "$UNIT-svc" 2>/dev/null; rm -rf "$UD/$UNIT.service" "$UD/$UNIT.service.d" "$UD/$UNIT-svc.service"; systemctl --user daemon-reload; systemctl --user reset-failed "$UNIT" "$UNIT-svc" 2>/dev/null; fi
  rm -rf "$W"
  echo "CLEANUP unit removed: $([ -e "$UD/$UNIT.service" ] && echo NO || echo yes); workspace $W removed: $([ -e "$W" ] && echo NO || echo yes)"
  case $SD in /mnt/ssd/afldb-d4-stage.??????) if [ "$STAGE" = "$SD/stage" ]; then rm -rf "$SD"; fi;; esac
  echo "CLEANUP stage dir $SD removed: $([ -e "$SD" ] && echo NO || echo yes)"
  local v=PASS; { [ "$F" = 0 ] && [ "$DONE" = 1 ]; } || v=FAIL
  [ "$DONE" = 1 ] || echo "D4 REHEARSAL ABORTED: stopped before the last section (see the STOP line above)"
  echo; echo "D4 REHEARSAL SKIPPED: $SK (a skip is neither a pass nor a failure; each carries its reason above)"
  echo "D4 REHEARSAL RESULT $v: $P passed, $F failed ($(date -u +%FT%TZ))"
  [ "$v" = PASS ]; exit $?
}
trap cleanup EXIT; trap 'exit 130' INT TERM HUP
ok()  { echo "REH PASS $1"; P=$((P+1)); }
no()  { echo "REH FAIL $1"; F=$((F+1)); }
sk()  { echo "REH SKIPPED $1"; SK=$((SK+1)); }
t()   { local n=$1; shift; if ( "$@" ); then ok "$n"; else no "$n"; fi; }          # must succeed
tn()  { local n=$1; shift; if ( "$@" ); then no "$n (expected a refusal)"; else ok "$n (refused as expected)"; fi; }
up()  { for i in $(seq 1 60); do curl -s -m 2 "http://127.0.0.1:$PORT/api/health" | grep -q '"status":"ok"' && return 0; sleep 0.5; done; return 1; }
main_pid() { systemctl --user show "$UNIT" -p MainPID --value; }
serving_line() { journalctl --user -u "$UNIT" -o cat --no-pager 2>/dev/null | grep '\[afldb\] serving build' | tail -n 1; }
links_are() { [ "$(readlink "$ROOT/current") $(readlink "$ROOT/previous")" = "releases/$1 releases/$2" ]; }
head_is() { [ "$(git -C "$1" rev-parse HEAD)" = "$2" ]; }
echo "== D4 REHEARSAL $(date -u +%FT%TZ) host=$(hostname) user=$(id -un) workspace=$W stage=$STAGE"
[ "$(ss -ltn | grep -c ":$PORT ")" = 0 ] || { echo "STOP port $PORT busy"; exit 1; }
[ -z "$(ls -d /home/arm/r1-* 2>/dev/null)" ] || { echo "STOP /home/arm/r1-* already exists: inspect before rehearsing"; exit 1; }
{ [ ! -e "$UD/$UNIT.service" ] && [ ! -e "$UD/$UNIT.service.d" ] && [ ! -e "$UD/$UNIT-svc.service" ]; } || { echo "STOP $UD/$UNIT.service* already exists: another run, or a residue; inspect"; exit 1; }
{ [ -d "$S" ] && [ -f "$H/stub-server.cjs" ] && [ -f "$H/make-release.mjs" ] && [ -f "$BUNDLE" ]; } || { echo "STOP the staged packet, the stub helpers or the bundle are missing"; exit 1; }

echo "-- 0. the packet pin and the node_modules pin"
t "SHA256SUMS: every staged member verifies (sha256sum -c --strict)" bash -c "cd '$S' && sha256sum -c --strict SHA256SUMS"
echo "SHA256SUMS digest (the RUNBOOK section 0 pin): $(sha256sum < "$S/SHA256SUMS" | cut -c1-64), $(wc -l < "$S/SHA256SUMS") lines"
t "the staged scripts directory holds exactly the manifest and its sixteen members (seventeen entries; C8 r7)" bash -c "[ \"\$(find '$S' -mindepth 1 -maxdepth 1 | wc -l)\" = 17 ]"
[ "$F" = 0 ] || { echo "STOP the staged packet does not match its manifest: nothing else is tested"; exit 1; }
LOCKF=$(dirname "$NM")/package-lock.json; LK=$(sha256sum < "$LOCKF" 2>/dev/null | cut -c1-64)
echo "node_modules package-lock: ${LK:-unreadable} ($LOCKF)"
t "the node_modules package-lock sha256 is $LOCK_SHA (production's lock after P2 = CAND5's; CAND-M's own lock b00efd0c is compared in section B)" bash -c "[ '$LK' = '$LOCK_SHA' ]"
[ "$F" = 0 ] || { echo "STOP node_modules does not match the pinned package-lock.json 984b4422 (or its lock file is not at $LOCKF)"; exit 1; }

# DATED PACKET, LITERAL-AGNOSTIC (2 Dec 2026; header item 17): read the shipped literals from the staged bytes and branch. DATED=0: every literal is PENDING
# (the earlier assertions, unchanged). DATED=1: SITTING_DATE is one real YYYY-MM-DD in P1, P2, P3 and rawhead, CUTOFF_LOCAL = "<SL> HH:MM" and
# RESTART_BY_LOCAL = "<SL> HH:MM" exactly 300 s later (the 30-minute rule: 5 minutes; times read from the literals, D-001). The FAKE CLOCK is a PATH-first `date` SHIM used only by the harness (no libfaketime on DEV):
# called without -d/--date/-r/-f/-s it runs `/usr/bin/date -d "@<FAKE_NOW_MS as seconds.millis>" <same args>`, else it execs the real date unchanged. The
# shipped scripts are never modified to obtain it.
nextday_awk() { # YYYY-MM-DD: the next calendar date by plain arithmetic, independent of GNU date (a cross-check, month and year ends included)
  awk -v d="$1" 'BEGIN { split(d, a, "-"); y = a[1] + 0; m = a[2] + 0; n = a[3] + 0; split("31 28 31 30 31 30 31 31 30 31 30 31", ml, " ")
    ml[2] = 28 + ((y % 4 == 0 && y % 100 != 0) || y % 400 == 0); n++; if (n > ml[m]) { n = 1; m++; if (m > 12) { m = 1; y++ } } printf "%04d-%02d-%02d\n", y, m, n }'; }
dshift() { date -u -d "@$(( $(date -u -d "$1 12:00:00 UTC" +%s) + $2 * 86400 ))" +%F; }   # DATE DAYS: the calendar date DAYS away (UTC-noon arithmetic; never `date -d "D 12:00 - 1 day"`, which GNU date reads as a -01:00 zone offset)
litof() { local v; v=$(sed -n "s/^$2='\([^']*\)'.*\$/\1/p" "$S/$1" 2> /dev/null); case $(grep -c . <<< "$v") in 1) printf '%s' "$v";; 0) printf MISSING;; *) printf MULTIPLE;; esac; }
SL=$(litof r1-p1-precheck.sh SITTING_DATE); CU=$(litof r1-p4-gate-promote.sh CUTOFF_LOCAL); RB=$(litof r1-p4-gate-promote.sh RESTART_BY_LOCAL)
for f in r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh r1-m119-migrate.sh; do [ "$(litof "$f" SITTING_DATE)" = "$SL" ] || SL=DIFFERS; done
TODAY=$(TZ=Australia/Melbourne date +%F)
if [ "$SL" = PENDING ]; then DATED=0
  t "shipped literals (PENDING branch): SITTING_DATE PENDING in P1, P2, P3, rawhead and r1-m119-migrate.sh; CUTOFF_LOCAL and RESTART_BY_LOCAL PENDING" bash -c "[ '$CU' = PENDING ] && [ '$RB' = PENDING ]"
else DATED=1
  dated_shape() { local hm='([01][0-9]|2[0-3]):[0-5][0-9]' c r; [[ $SL =~ ^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$ ]] && [ "$(date -u -d "$SL" +%F 2> /dev/null)" = "$SL" ] \
    && [[ $CU =~ ^$SL\ $hm$ ]] && [[ $RB =~ ^$SL\ $hm$ ]] && c=$(TZ=Australia/Melbourne date -d "$CU" +%s) && r=$(TZ=Australia/Melbourne date -d "$RB" +%s) && [ $(( r - c )) = 300 ]; }
  t "shipped literals (DATED branch): one real date '$SL' in P1, P2, P3 and rawhead; CUTOFF_LOCAL and RESTART_BY_LOCAL '$SL HH:MM', restart = cutoff + 300 s (got '$CU' '$RB')" dated_shape
  t "today in Australia/Melbourne ($TODAY) is not the sitting date $SL (the real-clock STOP checks and the fixture-dated copies need a different day; never rehearse on the sitting day itself)" bash -c "[ '$TODAY' != '$SL' ]"
fi
echo "  shipped literals: SITTING_DATE '$SL', CUTOFF_LOCAL '$CU', RESTART_BY_LOCAL '$RB' -> the $([ $DATED = 1 ] && echo DATED || echo PENDING) branch"
CLK=$W/clock; mkdir -p "$CLK"
cat > "$CLK/date" << 'SHIM'
#!/bin/bash
# rehearse-d4 FAKE-CLOCK SHIM (harness only). With -d/--date/-r/--reference/-f/--file/-s/--set among the arguments it execs the real date unchanged;
# otherwise it reads the clock as the instant FAKE_NOW_MS (epoch milliseconds, 13 digits) and prints it through the real date with the same arguments.
for a in "$@"; do
  case $a in -d*|--date|--date=*|-r*|--reference|--reference=*|-f*|--file|--file=*|-s*|--set|--set=*) exec /usr/bin/date "$@";; esac
done
[[ ${FAKE_NOW_MS:-} =~ ^[0-9]{13}$ ]] || { echo "date shim: FAKE_NOW_MS is unset or not 13 digits" >&2; exit 99; }
exec /usr/bin/date -d "@${FAKE_NOW_MS%???}.${FAKE_NOW_MS: -3}" "$@"
SHIM
chmod 0755 "$CLK/date"
fkms() { local s; s=$(TZ=Australia/Melbourne date -d "$1" +%s) || return 1; printf '%s' $(( s * 1000 + ${2:-0} )); }   # "YYYY-MM-DD HH:MM:SS" [MS] (Melbourne) -> epoch ms
atclock() { local ms=$1; shift; ( export PATH="$CLK:$PATH" FAKE_NOW_MS=$ms; hash -r; "$@" ); }                     # EPOCH_MS CMD...: CMD with the shim first on PATH
clk_ctl() { local F0 CT R0 W0 W1; F0=$(fkms "2026-12-16 10:45:00" 123)
  CT=$(atclock "$F0" bash -c 'TZ=Australia/Melbourne date "+%F %T %Z"; date +%s%3N; date -u +%FT%TZ; date -u -d "2026-01-02 03:04:05" +%s'); echo "  shim control at $F0: $(tr '\n' '|' <<< "$CT")"
  [ "$(sed -n 1p <<< "$CT")" = "2026-12-16 10:45:00 AEDT" ] && [ "$(sed -n 2p <<< "$CT")" = "$F0" ] && [ "$(sed -n 3p <<< "$CT")" = "2026-12-15T23:45:00Z" ] \
    && [ "$(sed -n 4p <<< "$CT")" = "$(date -u -d '2026-01-02 03:04:05' +%s)" ] || return 1
  W0=$(date +%s); R0=$(bash -c 'date +%s'); W1=$(date +%s); [ "$R0" -ge "$W0" ] && [ "$R0" -le "$W1" ] && [ "$R0" != "$(( F0 / 1000 ))" ]; }
t "the fake clock (date shim, PATH-first for the harness's own calls only): FAKE_NOW_MS=<2026-12-16 10:45:00.123 AEDT> reads 2026-12-16 10:45:00 AEDT, +%s%3N = the instant, -u +%FT%TZ = 2026-12-15T23:45:00Z, -d is passed through unchanged; WITHOUT the shim the same call reads the real clock" clk_ctl

echo "-- A. static checks and the production host guard (each production script refuses off afldb-prod)"
for f in "$S"/*.sh; do t "bash -n $(basename "$f")" bash -n "$f"; done
t "node --check r1-browser.cjs" "$NODE" --check "$S/r1-browser.cjs"
guard() { local out rc; out=$(bash "$@" < /dev/null 2>&1); rc=$?; [ "$rc" = 2 ] && grep -qx 'STOP not afldb-prod as arm: refused' <<< "$out"; }
t "guard r1-p1-precheck.sh <PREP>"                   guard "$S/r1-p1-precheck.sh" "$BASE"
t "guard r1-p2-ff.sh <PREP> <HOLD>"                  guard "$S/r1-p2-ff.sh" "$BASE" "$HOLD"
t "guard r1-p3-build.sh <HOLD>"                      guard "$S/r1-p3-build.sh" "$HOLD"
t "guard r1-p3b-build-check.sh <LOG>"                guard "$S/r1-p3b-build-check.sh" /home/arm/r1-build-20261201T000000Z.log
t "guard r1-p4-gate-promote.sh <NEW> <HOLD>"         guard "$S/r1-p4-gate-promote.sh" "$NEW" "$HOLD"
t "guard r1-p5-accept.sh <NEW> <INV> <HOLD>"         guard "$S/r1-p5-accept.sh" "$NEW" "$INV" "$HOLD"
t "guard r1-rawhead.sh baseline none"                guard "$S/r1-rawhead.sh" baseline none
t "guard r1-p6-observe.sh <NEW> <INV>"               guard "$S/r1-p6-observe.sh" "$NEW" "$INV"
t "guard r1-rollback.sh links"                       guard "$S/r1-rollback.sh" links
t "guard r1-rollback.sh verify <INV> <BUILD_ID>"     guard "$S/r1-rollback.sh" verify "$INV" "$NEWB"
t "guard r1-m119-migrate.sh backup <PREP> <HOLD>"    guard "$S/r1-m119-migrate.sh" backup "$BASE" "$HOLD"
t "guard r1-m119-migrate.sh apply <PREP> <HOLD> <DIR>" guard "$S/r1-m119-migrate.sh" apply "$BASE" "$HOLD" /home/arm/backups/afldb-r1-m119-pre-20261208T000000Z
t "guard r1-m119-migrate.sh verify"                  guard "$S/r1-m119-migrate.sh" verify
t "guard r1-reboot-check.sh start <END> (C8 r3)"     guard "$S/r1-reboot-check.sh" start 2027-01-01T22:00
tn "the guard helper is not vacuous (P5 with a malformed InvocationID stops for another reason)" guard "$S/r1-p5-accept.sh" "$NEW" notaninvocation "$HOLD"
tn "the guard helper is not vacuous (P4 without its HOLD_ID argument stops for another reason)"  guard "$S/r1-p4-gate-promote.sh" "$NEW"
t "the guard runs wrote nothing in /home/arm (no r1-* file, no tmux session r1-build)" bash -c "[ -z \"\$(ls -d /home/arm/r1-* 2>/dev/null)\" ] && ! tmux has-session -t r1-build 2>/dev/null"
# D4 amended (c): the origin is an explicit argument; withdrawn seams, a reused evidence directory and --print-config never reach the
# network. A curl shim first on PATH records any call (S9 uses curl only); a fake Playwright module records any load (the browser).
SHIM=$W/shim; NETLOG=$W/net.log; mkdir -p "$SHIM" "$W/fakepw"; : > "$NETLOG"
printf '#!/bin/sh\necho "CURL-CALL $*" >> %s\nexit 7\n' "$NETLOG" > "$SHIM/curl"; chmod 0755 "$SHIM/curl"
printf 'require("fs").writeFileSync(%s, "loaded\\n"); module.exports = { chromium: null };\n' "'$W/fakepw-loaded'" > "$W/fakepw/index.js"
nonet() { [ ! -s "$NETLOG" ] && [ ! -e "$W/fakepw-loaded" ]; }
s9() { ( cd "$W" && env PATH="$SHIM:$PATH" bash "$S/r1-s9-public-smoke.sh" "$@" ) 2>&1; }
br() { ( cd "$W" && "$NODE" "$S/r1-browser.cjs" "$@" ) 2>&1; }
s9_refuses() { # EXPECTED-TEXT DIR-THAT-MUST-NOT-APPEAR ARGS...: exit 2, the text, no new directory, no curl call
  local want=$1 d=$2 o rc; shift 2; o=$(s9 "$@"); rc=$?; echo "  s9 $* -> rc=$rc: $(tail -n 1 <<< "$o")"
  [ "$rc" = 2 ] && grep -qF -- "$want" <<< "$o" && [ ! -e "$d" ] && nonet; }
s9_base_empty() { local o rc; o=$( ( cd "$W" && env S9_BASE= PATH="$SHIM:$PATH" bash "$S/r1-s9-public-smoke.sh" https://beta.afldb.com "$W/s9-a" "$NEWB" "$SERVE_B" ) 2>&1 ); rc=$?
  echo "  s9 with S9_BASE= (empty) -> rc=$rc: $(tail -n 1 <<< "$o")"; [ "$rc" = 2 ] && grep -qF 'STOP S9_BASE is set in this shell' <<< "$o" && [ ! -e "$W/s9-a" ] && nonet; }
t "S9 refuses an inherited S9_BASE (set at all, here empty): exit 2, nothing created, no network" s9_base_empty
t "  ... even when the inherited S9_BASE is a loopback stub" bash -c "o=\$(cd '$W' && env S9_BASE=http://127.0.0.1:$PORT PATH='$SHIM':\$PATH bash '$S/r1-s9-public-smoke.sh' https://beta.afldb.com '$W/s9-b' '$NEWB' '$SERVE_B' 2>&1); [ \$? = 2 ] && grep -q 'STOP S9_BASE is set' <<< \"\$o\" && [ ! -e '$W/s9-b' ] && [ ! -s '$NETLOG' ]"
t "S9 refuses an origin that is neither https://beta.afldb.com nor loopback: exit 2, nothing created, no network" s9_refuses "is neither https://beta.afldb.com nor a loopback" "$W/s9-c" https://example.invalid "$W/s9-c" "$NEWB" "$SERVE_B"
t "S9 refuses the old two-argument form (no origin, no evidence directory)" s9_refuses 'STOP usage' "$W/$NEWB" "$NEWB" "$SERVE_B"
s9_print_live() { local o rc; o=$(s9 https://beta.afldb.com "$W/s9-live" "$NEWB" "$SERVE_B" --print-config); rc=$?; printf '%s\n' "$o" | sed 's/^/    | /'
  [ "$rc" = 0 ] && grep -qx "S9 CONFIG origin=https://beta.afldb.com mode=live evidence=$W/s9-live serving=$NEWB other=$SERVE_B curl=-q,--noproxy-all" <<< "$o" \
    && grep -q 'S9 CONFIG ONLY: nothing was created and nothing was contacted' <<< "$o" && [ ! -e "$W/s9-live" ] && nonet; }
t "S9 --print-config with the LIVE origin prints origin=https://beta.afldb.com mode=live and exits 0 without creating the directory or contacting anyone" s9_print_live
mkdir "$W/s9-used"; echo sentinel > "$W/s9-used/s9.txt"; SENT9=$(sha256sum < "$W/s9-used/s9.txt")
s9_reuse() { local o rc; o=$(s9 "http://127.0.0.1:$PORT" "$W/s9-used" "$NEWB" "$SERVE_B"); rc=$?; echo "  -> rc=$rc: $o"
  [ "$rc" = 2 ] && grep -q 'already exists or cannot be created' <<< "$o" && [ "$(sha256sum < "$W/s9-used/s9.txt")" = "$SENT9" ] && [ "$(ls -A "$W/s9-used")" = s9.txt ] && nonet; }
t "S9 refuses an existing evidence directory BEFORE writing or contacting: exit 2, the earlier s9.txt byte-identical, nothing added, no network" s9_reuse
br_refuses() { # EXPECTED-TEXT ENV-ASSIGNMENTS -- ARGS: exit 2, the text, Playwright never loaded, no output directory
  local want=$1 o rc; shift; local ev=(); while [ "$1" != -- ]; do ev+=("$1"); shift; done; shift
  o=$( ( cd "$W" && env "${ev[@]}" "$NODE" "$S/r1-browser.cjs" "$@" ) 2>&1 ); rc=$?; echo "  browser ${ev[*]} $* -> rc=$rc: $o"
  [ "$rc" = 2 ] && grep -qF -- "$want" <<< "$o" && [ ! -e "$W/br-x" ] && nonet; }
t "browser refuses an inherited R1_BROWSER_BASE (withdrawn seam), even a loopback one" br_refuses 'R1_BROWSER_BASE is set' R1_BROWSER_BASE=http://127.0.0.1:$PORT -- https://beta.afldb.com "$W/br-x" none
t "browser refuses an inherited R1_BROWSER_OUT (withdrawn seam)" br_refuses 'R1_BROWSER_OUT is set' R1_BROWSER_OUT="$W/br-x" -- https://beta.afldb.com "$W/br-x" none
t "browser refuses R1_HEADLESS with the live origin" br_refuses 'R1_HEADLESS is set: rehearsal settings are refused with the live origin' R1_HEADLESS=1 -- https://beta.afldb.com "$W/br-x" none
t "browser refuses R1_PLAYWRIGHT with the live origin" br_refuses 'R1_PLAYWRIGHT is set' R1_PLAYWRIGHT="$W/fakepw" -- https://beta.afldb.com "$W/br-x" none
t "browser refuses R1_BROWSER_COOKIE with the live origin" br_refuses 'R1_BROWSER_COOKIE is set' R1_BROWSER_COOKIE=afldb_beta=x -- https://beta.afldb.com "$W/br-x" none
t "browser refuses an origin that is neither live nor loopback" br_refuses 'is neither https://beta.afldb.com nor a loopback' R1_X=1 -- https://example.invalid "$W/br-x" none
t "browser refuses the old one-argument form" br_refuses 'STOP usage' R1_X=1 -- none
br_print_live() { local o rc; o=$(br https://beta.afldb.com "$W/br-live" 1897 --print-config); rc=$?; printf '%s\n' "$o" | sed 's/^/    | /'
  [ "$rc" = 0 ] && grep -q "^BROWSER CONFIG origin=https://beta.afldb.com mode=live out=$W/br-live unaccepted=1897 playwright=" <<< "$o" \
    && grep -q ' headless=no cookie-seam=no$' <<< "$o" && grep -q 'BROWSER CONFIG ONLY' <<< "$o" && [ ! -e "$W/br-live" ] && nonet; }
t "browser --print-config with the LIVE origin prints origin, out and the resolved Playwright path and exits 0 without creating, loading or contacting" br_print_live
mkdir "$W/br-used"; echo sentinel > "$W/br-used/result.json"; SENTB=$(sha256sum < "$W/br-used/result.json")
br_reuse() { local o rc; o=$( ( cd "$W" && env R1_PLAYWRIGHT="$W/fakepw" R1_HEADLESS=1 "$NODE" "$S/r1-browser.cjs" "http://127.0.0.1:$PORT" "$W/br-used" none ) 2>&1 ); rc=$?; echo "  -> rc=$rc: $o"
  [ "$rc" = 2 ] && grep -q 'already exists or cannot be created (EEXIST)' <<< "$o" && [ "$(sha256sum < "$W/br-used/result.json")" = "$SENTB" ] && [ "$(ls -A "$W/br-used")" = result.json ] && nonet; }
t "browser refuses an existing output directory BEFORE loading Playwright: exit 2, EEXIST, the earlier result.json byte-identical, fake Playwright never loaded" br_reuse
fn() { local b; b=$(sed -n "/^$2() {/,/^}/p" "$1"); if [ "$(printf '%s\n' "$b" | wc -l)" -ge 3 ] && [ "$(printf '%s\n' "$b" | tail -n 1)" = "}" ]; then printf '%s\n' "$b" | sha256sum | cut -c1-64; else echo "EMPTY:$1"; fi; }
t "serving_identity identical in P1, P5 and rollback" bash -c "[ '$(fn "$S/r1-p1-precheck.sh" serving_identity)' = '$(fn "$S/r1-p5-accept.sh" serving_identity)' ] && [ '$(fn "$S/r1-p5-accept.sh" serving_identity)' = '$(fn "$S/r1-rollback.sh" serving_identity)' ]"
t "revalidate_ordinals identical in P5 and rollback" bash -c "[ '$(fn "$S/r1-p5-accept.sh" revalidate_ordinals)' = '$(fn "$S/r1-rollback.sh" revalidate_ordinals)' ]"
for g in afldb_root_file afldb_lease_check afldb_lease; do
  t "r12 lease function $g identical in P2, P3, P4 and P5" bash -c "[ '$(fn "$S/r1-p2-ff.sh" $g)' = '$(fn "$S/r1-p3-build.sh" $g)' ] && [ '$(fn "$S/r1-p3-build.sh" $g)' = '$(fn "$S/r1-p4-gate-promote.sh" $g)' ] && [ '$(fn "$S/r1-p4-gate-promote.sh" $g)' = '$(fn "$S/r1-p5-accept.sh" $g)' ]"
  t "r12 lease function $g identical in P2 and r1-m119-migrate.sh (CAND5)" bash -c "[ '$(fn "$S/r1-p2-ff.sh" $g)' = '$(fn "$S/r1-m119-migrate.sh" $g)' ]"
done
lzblk() { sed -n '/^# --- R6 r12 use lease/,/^# --- end of the r12 use lease$/p' "$1"; }
lz_same() { local f; for f in r1-p3-build r1-p4-gate-promote r1-p5-accept r1-m119-migrate r1-writer-guard; do [ "$(lzblk "$S/$f.sh" | sha256sum)" = "$(lzblk "$S/r1-p2-ff.sh" | sha256sum)" ] || return 1; done; [ "$(lzblk "$S/r1-p2-ff.sh" | wc -l)" -gt 20 ]; }
t "the whole r12 lease block (comment included) is byte-identical in P2, P3, P4, P5, r1-m119-migrate.sh and r1-writer-guard.sh (C8 r7)" lz_same
m119blk() { sed -n '/^# --- CAND5 migration 119 state (8 Dec 2026)/,/^# --- end of the CAND5 migration 119 state$/p' "$1"; }
m119_same() { local a b; a=$(m119blk "$S/r1-m119-migrate.sh" | sha256sum | cut -c1-64); b=$(m119blk "$S/r1-p4-gate-promote.sh" | sha256sum | cut -c1-64)
  echo "  m119 state block: $(m119blk "$S/r1-m119-migrate.sh" | wc -l) lines, sha256 $a (m119) / $b (P4)"; [ "$a" = "$b" ] && [ "$(m119blk "$S/r1-p4-gate-promote.sh" | wc -l)" -gt 40 ]; }
t "the CAND5 migration 119 state block is byte-identical in r1-m119-migrate.sh and P4 (more than 40 lines)" m119_same
for f in r1-p1-precheck r1-p2-ff r1-p3b-build-check r1-p5-accept r1-rawhead r1-p6-observe r1-rollback; do R1_LIB_ONLY=1 . "$S/$f.sh"; done

echo "-- B. disposable Git: bare origin (main = BASE = PREP = the tested commit <T> $BASE) and a checkout on main at OLD 17822b29"
git clone -q --bare "$BUNDLE" "$W/origin.git" && git -C "$W/origin.git" symbolic-ref HEAD refs/heads/main
origin_main_is_base() { [ "$(git ls-remote "$W/origin.git" refs/heads/main | cut -f1)" = "$BASE" ]; }
origin_history() { local c; for c in $BASE $CAND $CAND5 $DEV5 $PCAND $SUPC $MERGE1 $OLD $SERVE $TESTED $PREVC; do [ "$(git -C "$W/origin.git" cat-file -t "$c")" = commit ] || return 1; done
  git -C "$W/origin.git" merge-base --is-ancestor "$CAND" "$BASE" && [ "$CAND" != "$BASE" ] && git -C "$W/origin.git" merge-base --is-ancestor "$CAND5" "$CAND" && git -C "$W/origin.git" merge-base --is-ancestor "$DEV5" "$CAND5" \
  && git -C "$W/origin.git" merge-base --is-ancestor "$PCAND" "$DEV5" && git -C "$W/origin.git" merge-base --is-ancestor "$MERGE1" "$PCAND" \
  && git -C "$W/origin.git" merge-base --is-ancestor "$SUPC" "$MERGE1" && git -C "$W/origin.git" merge-base --is-ancestor "$OLD" "$SUPC" \
  && git -C "$W/origin.git" merge-base --is-ancestor "$TESTED" "$OLD" && git -C "$W/origin.git" merge-base --is-ancestor "$SERVE" "$OLD"; }
t "origin refs/heads/main = BASE = PREP = <T> $BASE (ls-remote)" origin_main_is_base
t "origin holds PREP (= <T>), CAND-M 3439bb3f, CAND5 24a21815, DEV5 0fed73d1, a21eeb05, 18a018d6, dbbfc524, OLD, SERVE, TESTED and c8d4202a as commits; PREP strictly descends from CAND-M, CAND-M from CAND5, CAND5 from DEV5, DEV5 from a21eeb05, a21eeb05 from dbbfc524, dbbfc524 from 18a018d6, 18a018d6 from OLD, OLD from TESTED and SERVE" origin_history
base_manifest() { git -C "$W/origin.git" show "$BASE:docs/v2/evidence/release-18a018d6-successor-20261201/scripts/SHA256SUMS" | cmp -s - "$S/SHA256SUMS" && [ "$(git -C "$W/origin.git" show "$BASE:docs/v2/evidence/release-18a018d6-successor-20261201/scripts/SHA256SUMS" | wc -l)" = 16 ]; }
t "SHA256SUMS at the bundle's main (BASE = <T>) is byte-identical to the staged manifest (16 lines): the reviewed main carries exactly the packet under test" base_manifest
lock_sets() { local ckl=$W/candm-package-lock.json; git -C "$W/origin.git" show "$CAND:package-lock.json" > "$ckl" && [ "$(sha256sum < "$ckl" | cut -c1-64)" = "$CAND_LOCK_SHA" ] && "$NODE" -e '
const a = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), b = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
const strip = (l) => { const p = { ...l.packages }; p[""] = { ...p[""] }; delete p[""].engines; return p; };
const pa = strip(a), pb = strip(b), ka = Object.keys(pa), kb = Object.keys(pb);
const same = ka.length === kb.length && ka.every((k) => JSON.stringify(pa[k]) === JSON.stringify(pb[k]));
console.log("  lock packages " + ka.length + " vs " + kb.length + "; identical apart from the root engines: " + same);
process.exit(same && ka.length === 553 ? 0 : 1);' "$LOCKF" "$ckl"; }
t "CAND-M's package-lock.json is b00efd0c and the node_modules tree's lock (984b4422) holds the same 553 package entries apart from the root engines (so these tests run on CAND-M's package set)" lock_sets
git clone -q -b main "$W/origin.git" "$CHK" && git -C "$CHK" reset -q --hard "$OLD"
chk_start_state() { [ "$(git -C "$CHK" rev-parse --abbrev-ref HEAD) $(git -C "$CHK" rev-parse HEAD) $(git -C "$CHK" rev-parse origin/main)" = "main $OLD $BASE" ] && [ -z "$(git -C "$CHK" status --porcelain)" ]; }
t "checkout on main at OLD 17822b29, clean, origin/main = PREP = <T>" chk_start_state
t "c8d4202a4cb3 resolves to the full PREV revision" bash -c "[ \"\$(git -C '$CHK' rev-parse 'c8d4202a4cb3^{commit}')\" = $PREVC ]"
SEC1=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'); SEC2=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
umask 077; printf '%s\n' "PORT=$PORT" AFLDB_WORKERS=2 AFLDB_BETA_GATE=on AFLDB_BETA_EPOCH=1 "AFLDB_SESSION_SECRET=$SEC1" \
  "AFLDB_REVALIDATE_URL=http://127.0.0.1:$PORT/api/internal/revalidate-season" "AFLDB_REVALIDATE_SECRET=$SEC2" > "$CHK/.env"; umask 022
t ".env is ignored (porcelain still empty)" bash -c "[ -z \"\$(git -C '$CHK' status --porcelain)\" ]"
git clone -q "$W/origin.git" "$W/a2"   # a second throw-away clone for the function tests of A3 and the tool-pin check

echo "-- A2. the exact NEW_ID/current patterns and the P3 TC guard, cut out of the scripts and evaluated (an empty extraction never passes)"
patexpr() { local pre='\[\[ \$' o; o=$(grep -oE "${pre}${2} =~ [^ ]+ ]]" "$1") || return 1; [ "$(printf '%s\n' "$o" | grep -c .)" = 1 ] && printf '%s\n' "$o"; }
patok() { local e; e=$(patexpr "$1" "$2") && [ -n "$e" ] || return 1; ( printf -v "$2" %s "$3"; eval "$e" ); }
patno() { local e; e=$(patexpr "$1" "$2") && [ -n "$e" ] || return 1; ! ( printf -v "$2" %s "$3"; eval "$e" ); }
for sc in r1-p3b-build-check r1-p4-gate-promote r1-p5-accept r1-p6-observe; do echo "  extracted $sc: $(patexpr "$S/$sc.sh" NEW_ID)"; done
echo "  extracted r1-rollback: $(patexpr "$S/r1-rollback.sh" FROM)"
for sc in r1-p3b-build-check r1-p4-gate-promote r1-p5-accept r1-p6-observe; do
  t "$sc NEW_ID pattern accepts 3439bb3f3c5e-R1D4x"                patok "$S/$sc.sh" NEW_ID 3439bb3f3c5e-R1D4x
  t "$sc NEW_ID pattern refuses the superseded CAND5 prefix 24a21815706d-R1D4x" patno "$S/$sc.sh" NEW_ID 24a21815706d-R1D4x
  t "$sc NEW_ID pattern refuses the superseded a21eeb05c18f-R1D4x (CAND5)" patno "$S/$sc.sh" NEW_ID a21eeb05c18f-R1D4x
  t "$sc NEW_ID pattern refuses the DEV5 prefix 0fed73d17e12-R1D4x (CAND5)" patno "$S/$sc.sh" NEW_ID 0fed73d17e12-R1D4x
  t "$sc NEW_ID pattern accepts the sandbox id $NEW"               patok "$S/$sc.sh" NEW_ID "$NEW"
  t "$sc NEW_ID pattern refuses the superseded 18a018d6c086-R1D4x" patno "$S/$sc.sh" NEW_ID 18a018d6c086-R1D4x
  t "$sc NEW_ID pattern refuses the stale 17822b29e6de-R1D4x"      patno "$S/$sc.sh" NEW_ID 17822b29e6de-R1D4x
  t "$sc NEW_ID pattern refuses the decoy $DECOY"                  patno "$S/$sc.sh" NEW_ID "$DECOY"
  t "$sc NEW_ID pattern refuses the PREP (= <T>) prefix ${BASE:0:12}-R1D4x"        patno "$S/$sc.sh" NEW_ID "${BASE:0:12}-R1D4x"
  t "$sc NEW_ID pattern refuses the 1 Dec merge prefix dbbfc524f1c6-R1D4x"  patno "$S/$sc.sh" NEW_ID dbbfc524f1c6-R1D4x
  t "$sc NEW_ID pattern refuses the serving prefix 7d92042fd110-R1D4x"      patno "$S/$sc.sh" NEW_ID 7d92042fd110-R1D4x
  t "$sc NEW_ID pattern refuses an empty suffix 3439bb3f3c5e-"              patno "$S/$sc.sh" NEW_ID 3439bb3f3c5e-
  t "$sc NEW_ID pattern refuses a leading character X3439bb3f3c5e-R1D4x"    patno "$S/$sc.sh" NEW_ID X3439bb3f3c5e-R1D4x
done
for sc in r1-p3b-build-check r1-p4-gate-promote r1-p5-accept; do
  t "$sc NEW_ID pattern refuses the serving release $SERVE_ID (the rollback target is never a promotion)" patno "$S/$sc.sh" NEW_ID "$SERVE_ID"
done
t "r1-p6-observe NEW_ID pattern accepts exactly the serving release $SERVE_ID (the form after a rollback)" patok "$S/r1-p6-observe.sh" NEW_ID "$SERVE_ID"
t "r1-p6-observe NEW_ID pattern refuses ${SERVE_ID}x (anchored)"                                          patno "$S/r1-p6-observe.sh" NEW_ID "${SERVE_ID}x"
t "r1-rollback current pattern accepts releases/3439bb3f3c5e-R1D4x"       patok "$S/r1-rollback.sh" FROM releases/3439bb3f3c5e-R1D4x
t "r1-rollback current pattern refuses releases/24a21815706d-R1D4x (the superseded CAND5)" patno "$S/r1-rollback.sh" FROM releases/24a21815706d-R1D4x
t "r1-rollback current pattern refuses releases/a21eeb05c18f-R1D4x (the superseded 2 Dec candidate)" patno "$S/r1-rollback.sh" FROM releases/a21eeb05c18f-R1D4x
t "r1-rollback current pattern refuses releases/18a018d6c086-R1D4x (the superseded candidate)" patno "$S/r1-rollback.sh" FROM releases/18a018d6c086-R1D4x
t "r1-rollback current pattern refuses releases/17822b29e6de-R1D4x"       patno "$S/r1-rollback.sh" FROM releases/17822b29e6de-R1D4x
t "r1-rollback current pattern refuses releases/7d92042fd110-R1D4x"       patno "$S/r1-rollback.sh" FROM releases/7d92042fd110-R1D4x
t "r1-rollback current pattern refuses the serving release (nothing to roll back)" patno "$S/r1-rollback.sh" FROM "releases/$SERVE_ID"
gate_line_ok() { [ -n "$1" ] && [ "$(printf '%s\n' "$1" | wc -l)" = 1 ]; }
P3S=$S/r1-p3-build.sh
TCA=$(sed -n "s/^\(TC_EVIDENCE='[^']*'\).*\$/\1/p" "$P3S"); TCG=$(sed -n '/^\[ "\$TC_EVIDENCE" != PENDING ]/p' "$P3S"); echo "  extracted P3: $TCA | $TCG"
tc_literal() { [ "$(printf '%s\n' "$TCA" | grep -c .)" = 1 ] && [ "$TCA" != "TC_EVIDENCE='PENDING'" ] && [[ $TCA == *"$CAND"* && $TCA == *2026-12-22* && $TCA == *q-typecheck* && $TCA == *b00efd0c* && $TCA == *issue351-candm-repin-20261222/lifecycle* ]]; }
tc_run() { ( eval "$1"; eval "$TCG"; echo GATE-OPEN ) 2>&1; }
tc_stops() { local o; gate_line_ok "$TCG" || return 1; o=$(tc_run "TC_EVIDENCE='PENDING'"); ! grep -q GATE-OPEN <<< "$o" && grep -q '^STOP type-check evidence PENDING' <<< "$o"; }
tc_control() { local o; gate_line_ok "$TCG" || return 1; o=$(tc_run "$TCA"); grep -q GATE-OPEN <<< "$o"; }
t "P3 TC_EVIDENCE is one assignment naming CAND-M $CAND, the 2026-12-22 qualification run (q-typecheck, lock b00efd0c) and its record issue351-candm-repin-20261222/lifecycle/ (not PENDING)" tc_literal
t "P3 guard line still STOPs on a PENDING value (evaluated: no GATE-OPEN, the STOP text is printed)" tc_stops
t "P3 guard line lets the packet's own TC_EVIDENCE through (the shipped value opens it)" tc_control

echo "-- A3. the D4 amended checks and bound tools (findings (a), (b), (f)): block identity, call order in each main, and the functions on real checkouts"
blk() { sed -n "/^# --- D4 amended $2 (2 Dec 2026)/,/^# --- end of the D4 amended $2\$/p" "$1"; }
CHB=$(blk "$S/r1-p1-precheck.sh" checks | sha256sum | cut -c1-64); CHN=$(blk "$S/r1-p1-precheck.sh" checks | wc -l)
echo "  checks block in P1: $CHN lines, sha256 $CHB"
chn_ok() { [ "$CHN" -gt 30 ]; }
t "the checks block exists in P1 (more than 30 lines)" chn_ok
blk_same() { [ "$(blk "$1" "$2" | sha256sum | cut -c1-64)" = "$3" ]; }
for f in r1-p2-ff r1-p3-build r1-p3b-build-check r1-p4-gate-promote r1-p5-accept r1-rawhead r1-rollback r1-m119-migrate; do
  t "the checks block in $f.sh is byte-identical to P1's" blk_same "$S/$f.sh" checks "$CHB"
done
TBB=$(blk "$S/r1-p5-accept.sh" 'bound tools' | sha256sum | cut -c1-64)
pins_of() { sed -n "/^R1_TOOLS_PINS='/,/'\$/p" "$1" | sed -e "s/^R1_TOOLS_PINS='//" -e "s/'\$//"; }
tools_blk() { blk_same "$S/r1-rollback.sh" 'bound tools' "$TBB" && [ "$(pins_of "$S/r1-p5-accept.sh" | grep -cE '^[0-9a-f]{64}  ')" = 7 ] && grep -qx "R1_TOOLS_REV=$CAND" "$S/r1-p5-accept.sh"; }
t "the bound-tools block is byte-identical in P5 and rollback, names R1_TOOLS_REV=CAND and holds seven pins" tools_blk
pins_ok() { local d=$W/pinchk; rm -rf "$d"; mkdir "$d"; pins_of "$S/r1-p5-accept.sh" > "$W/pins.txt"
  git -C "$W/a2" archive "$CAND" $(awk '{print $2}' "$W/pins.txt") | tar -x -C "$d" && (cd "$d" && sha256sum -c --strict --quiet "$W/pins.txt"); }
t "the seven tool pins equal the sha256 of those paths at CAND (git archive of CAND, sha256sum -c --strict)" pins_ok
nomask() { ! grep -nF '[ -z "$(git status --porcelain)" ]' "$S"/*.sh; }
t "no member still uses the masked form [ -z \"\$(git status --porcelain)\" ]" nomask
mainof() { sed -n '/^main() {/,/^}/p' "$1"; }
lno() { mainof "$1" | grep -nF -- "$2" | head -n 1 | cut -d: -f1; }   # first line in main containing the fixed string, or empty
before() { local a b; a=$(lno "$1" "$2"); b=$(lno "$1" "$3"); echo "  $(basename "$1"): '$2' at main+${a:-none}, '$3' at main+${b:-none}"; [[ $a =~ ^[0-9]+$ && $b =~ ^[0-9]+$ ]] && [ "$a" -lt "$b" ]; }
t "P1: the sitting-date check precedes the start-checkout gate"                     before "$S/r1-p1-precheck.sh" 'r1_sitting_date "$SITTING_DATE" || exit 1' 'r1_start_checkout "$CHK" "$SERVE" "$OLD" "$CAND" || exit 1'
t "P1: the start-checkout gate precedes the FIRST node call (no checkout tool runs on an unproved checkout)" before "$S/r1-p1-precheck.sh" 'r1_start_checkout "$CHK" "$SERVE" "$OLD" "$CAND" || exit 1' '"$N"'
p1_service() { [ "$(mainof "$S/r1-p1-precheck.sh" | grep -cx 'r1_service_state afldb || exit 1')" = 1 ] && ! mainof "$S/r1-p1-precheck.sh" | grep -q 'echo "PASS active'; }
t "P1: the service state is checked by r1_service_state with || exit 1, and no other line prints a service PASS" p1_service
t "P1 (re-pin r2, R2-003): the service-state check precedes the first checkout tool (deploy/release.mjs verify)" before "$S/r1-p1-precheck.sh" 'r1_service_state afldb || exit 1' '"$N" deploy/release.mjs verify "$CUR"'
t "P3b (re-pin r2, R2-006): r1_at_cand precedes the first checkout tool (deploy/release.mjs verify)" before "$S/r1-p3b-build-check.sh" 'r1_at_cand "$CHK" "$CAND" || exit 1' '"$N" deploy/release.mjs verify "$NEW_ID"'
t "P2: the sitting-date check precedes the lease"                                    before "$S/r1-p2-ff.sh" 'r1_sitting_date "$SITTING_DATE" || exit 1' 'afldb_lease "$HOLD_ID" || exit 1'
t "P3: the sitting-date check precedes the TC guard"                                 before "$S/r1-p3-build.sh" 'r1_sitting_date "$SITTING_DATE" || exit 1' '[ "$TC_EVIDENCE" != PENDING ]'
t "P3: the TC guard precedes the lease"                                              before "$S/r1-p3-build.sh" '[ "$TC_EVIDENCE" != PENDING ]' 'afldb_lease "$HOLD_ID" || exit 1'
t "P3: the CAND/clean check precedes the build session"                              before "$S/r1-p3-build.sh" 'r1_at_cand "$CHK" "$CAND" || exit 1' 'tmux new-session'
tc_once() { [ "$(grep -cF -- '--typecheck-evidence "$TC_EVIDENCE"' "$P3S")" = 1 ]; }
t "P3: TC_EVIDENCE is used once, as --typecheck-evidence"                            tc_once
p3b_at() { mainof "$S/r1-p3b-build-check.sh" | grep -qx 'r1_at_cand "$CHK" "$CAND" || exit 1'; }
t "P3b: the CAND/clean check is r1_at_cand"                                          p3b_at
t "P4: the CAND/clean check precedes the lease"                                      before "$S/r1-p4-gate-promote.sh" 'r1_at_cand "$CHK" "$CAND" ||' 'afldb_lease "$HOLD_ID" || exit 1'
t "P4: the restart deadline is at most 30 minutes after the cutoff (checked before the lease)" before "$S/r1-p4-gate-promote.sh" '[ $((RESTART_BY - CUTOFF)) -le 1800 ]' 'afldb_lease "$HOLD_ID" || exit 1'
# Astra r1 (R2-008): P4 runs only on the date of CUTOFF_LOCAL (real zone data), so a leftover unpromoted build cannot be promoted another day.
t "P4 (Astra r1): the sitting-date check on the date of CUTOFF_LOCAL follows the 30-minute check"  before "$S/r1-p4-gate-promote.sh" '[ $((RESTART_BY - CUTOFF)) -le 1800 ]' 'r1_sitting_date "${CUTOFF_LOCAL%% *}"'
t "P4 (Astra r1): the sitting-date check precedes r1_at_cand"                       before "$S/r1-p4-gate-promote.sh" 'r1_sitting_date "${CUTOFF_LOCAL%% *}"' 'r1_at_cand "$CHK"'
t "P4 (Astra r1): the sitting-date check precedes the lease"                        before "$S/r1-p4-gate-promote.sh" 'r1_sitting_date "${CUTOFF_LOCAL%% *}"' 'afldb_lease "$HOLD_ID"'
p4_guard_order() { before "$S/r1-p4-gate-promote.sh" 'm119_state "$CHK/.env" 119 ||' 'm119_guard "$CHK/.env" before-promote ||' && before "$S/r1-p4-gate-promote.sh" 'm119_guard "$CHK/.env" before-promote ||' 'deploy/release.mjs host-gate'; }
t "P4 (CAND5, reviewer F-004): the 119-state check follows the lease"            before "$S/r1-p4-gate-promote.sh" 'afldb_lease "$HOLD_ID" || exit 1' 'm119_state "$CHK/.env" 119 ||'
t "P4 (CAND5): the 119-state check precedes the host gate (and so the promote)"    before "$S/r1-p4-gate-promote.sh" 'm119_state "$CHK/.env" 119 ||' 'deploy/release.mjs host-gate'
t "P4 (C8 r7): the writer guard follows the 119-state check and precedes the host gate" p4_guard_order
sl_blk() { sed -n '/^# --- C8 r9 serving lock/,/^# --- end of the C8 r9 serving lock/p' "$1"; }
sl_same() { [ "$(sl_blk "$S/r1-rollback.sh" | grep -c .)" -gt 8 ] && [ "$(sl_blk "$S/r1-p4-gate-promote.sh" | sha256sum)" = "$(sl_blk "$S/r1-rollback.sh" | sha256sum)" ] && [ "$(sl_blk "$S/r1-writer-guard.sh" | sha256sum)" = "$(sl_blk "$S/r1-rollback.sh" | sha256sum)" ]; }
t "C8 r9: the serving lock block is byte-identical in P4, the rollback and the writer guard" sl_same
t "P4 (C8 r9): the serving lock follows the lease" before "$S/r1-p4-gate-promote.sh" 'afldb_lease "$HOLD_ID" || exit 1' 'r1_serving_lock "$ROOT" "$(id -u)" make 0 ||'
t "P4 (C8 r9): the serving lock precedes the 119-state check (and so the guard check and the promote)" before "$S/r1-p4-gate-promote.sh" 'r1_serving_lock "$ROOT" "$(id -u)" make 0 ||' 'm119_state "$CHK/.env" 119 ||'
t "rollback (C8 r9): the serving lock precedes the guard check" before "$S/r1-rollback.sh" 'r1_serving_lock "$ROOT" "$(id -u)" make 30 || exit 1' 'rb_guard "$CHK/.env"'
t "rollback (C8 r9): the guard check precedes the first look at the links and any tool" before "$S/r1-rollback.sh" 'rb_guard "$CHK/.env"' 'FROM=$(readlink "$ROOT/current")'
t "m119: the sitting-date check precedes the lease"                                before "$S/r1-m119-migrate.sh" 'r1_sitting_date "$SITTING_DATE" || exit 1' 'afldb_lease "$HOLD_ID" || exit 1'
t "m119: r1_at_cand precedes m119_bytes"                                           before "$S/r1-m119-migrate.sh" 'r1_at_cand "$CHK" "$CAND" || exit 1' 'm119_bytes "$CHK" "$CAND" || exit 1'
t "m119: m119_bytes precedes the backup row"                                       before "$S/r1-m119-migrate.sh" 'm119_bytes "$CHK" "$CAND" || exit 1' 'm119_row_backup'
m119_hook() { [ "$(mainof "$S/r1-m119-migrate.sh" | grep -cF 'm119_row_apply "$CHK" "$ENVF" "$BD" "m119_last_look $HOLD_ID $ENVF" || exit 1')" = 1 ] && grep -qF 'm119_last_look() { afldb_lease_check "$1" before-migrate && m119_guard "$2" before-migrate; }' "$S/r1-m119-migrate.sh"; }
t "m119 apply passes the lease re-check and the writer guard (C8 r7) as the hook run immediately before the runner writes" m119_hook
m119_vgate() { local v; v=$(mainof "$S/r1-m119-migrate.sh" | sed -n '/^  verify)$/,/;;$/p'); echo "  verify branch: $(grep -c . <<< "$v") lines"   # review-fixes 8 Dec, B-01
  [ "$(sed -n 2p <<< "$v")" = '    r1_sitting_date "$SITTING_DATE" || exit 1' ] && [ "$(sed -n 3p <<< "$v")" = '    m119_state "$ENVF" 119 || exit 1' ] && [ "$(mainof "$S/r1-m119-migrate.sh" | grep -c 'r1_sitting_date "$SITTING_DATE" || exit 1')" = 3 ]; }
t "m119 verify (B-01): the sitting-date check is the branch's first command, directly before its one state read; all three modes carry it" m119_vgate
p4_sd_exit() { [ "$(mainof "$S/r1-p4-gate-promote.sh" | grep -cE '^r1_sitting_date "\$\{CUTOFF_LOCAL%% \*\}" \|\| \{ .*exit 1; \}')" = 1 ]; }
t "P4 (Astra r1): the sitting-date check is one line that exits 1 on a refusal (no bare test)" p4_sd_exit
tb_only() { local bad; bad=$(mainof "$1" | grep -E 'deploy/release\.mjs|deploy/post-install-check\.sh|revalidate-season\.ts' \
  | grep -vE '"\$TB/deploy/release\.mjs"|"\$TB/deploy/post-install-check\.sh"|cd "\$TB" && npx --no-install tsx tools/maintenance/revalidate-season\.ts')
  [ -z "$bad" ] || { printf '  NOT from $TB: %s\n' "$bad"; return 1; }; }
t "P5: every release.mjs, post-install-check.sh and revalidate-season.ts call in main runs from \$TB (none from the checkout)" tb_only "$S/r1-p5-accept.sh"
t "rollback: the same holds for links and verify"                                    tb_only "$S/r1-rollback.sh"
t "P5: r1_bind_tools precedes the first \$TB use"                                     before "$S/r1-p5-accept.sh" 'r1_bind_tools "$CHK" || exit 1' '"$TB/'
p5_trig() { grep -q 'FAIL 5 service state (rollback trigger)' "$S/r1-p5-accept.sh"; }
t "P5: the service-state check is a rollback trigger (check 5)"                      p5_trig
rh_sd() { mainof "$S/r1-rawhead.sh" | grep -q 'r1_sitting_date "$SITTING_DATE" || exit 1' && grep -qF '"/home/arm/r1-rawhead-baseline-3439bb3f-$SITTING_DATE.json"' "$S/r1-rawhead.sh"; }
t "rawhead: baseline mode checks the sitting date, and the baseline file is named for it" rh_sd
sd_lit() { [ "$(grep -c "^SITTING_DATE='$SL'" "$1")" = 1 ] && [ "$(grep -c '^SITTING_DATE=' "$1")" = 1 ]; }   # DATED PACKET: $SL is the shipped literal (PENDING, or the date)
for f in r1-p1-precheck r1-p2-ff r1-p3-build r1-rawhead r1-m119-migrate; do
  t "$f.sh ships SITTING_DATE='$SL' (exactly one top-level literal)" sd_lit "$S/$f.sh"
done
# The functions themselves (sourced above with R1_LIB_ONLY=1 from the shipped bytes), on the a2 clone of the disposable origin.
A=$W/a2
cs() { ( r1_start_checkout "$A" "$SERVE" "$OLD" "$CAND" ) 2>&1; }
cs_ok() { local o rc; o=$(cs); rc=$?; echo "  r1_start_checkout -> rc=$rc: $o"; [ "$rc" = 0 ] && grep -q "^PASS start checkout $1 on main, git status exit 0, porcelain empty\$" <<< "$o"; }
cs_no() { local o rc; o=$(cs); rc=$?; echo "  r1_start_checkout -> rc=$rc: $(head -n 2 <<< "$o" | tr '\n' ' ')"; [ "$rc" = 1 ] && grep -qF -- "$1" <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
ac() { ( r1_at_cand "$A" "$CAND" ) 2>&1; }
ac_ok() { local o rc; o=$(ac); rc=$?; echo "  r1_at_cand -> rc=$rc: $o"; [ "$rc" = 0 ] && grep -qx "PASS checkout HEAD = CAND $CAND, git status exit 0, porcelain empty" <<< "$o"; }
ac_no() { local o rc; o=$(ac); rc=$?; echo "  r1_at_cand -> rc=$rc: $(head -n 2 <<< "$o" | tr '\n' ' ')"; [ "$rc" = 1 ] && grep -qF -- "$1" <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
git -C "$A" checkout -q -B main "$OLD"
t "start checkout: OLD 17822b29 on main, clean -> PASS"             cs_ok "$OLD"
git -C "$A" reset -q --hard "$SERVE";  t "start checkout: SERVE 7d92042f -> PASS" cs_ok "$SERVE"
git -C "$A" reset -q --hard "$CAND";   t "start checkout: CAND-M 3439bb3f -> PASS"  cs_ok "$CAND"
for c in "$SUPC superseded-CAND-18a018d6" "$PCAND superseded-CAND-a21eeb05" "$DEV5 DEV5-0fed73d1" "$CAND5 superseded-CAND5-24a21815" "$BASE PREP-the-tested-commit" "$MERGE1 1-Dec-main-dbbfc524" "$TESTED TESTED-69538980"; do
  read -r cc cn <<< "$c"; git -C "$A" reset -q --hard "$cc"
  t "start checkout: $cn on main -> STOP (not an allowed HEAD), no PASS" cs_no "is none of SERVE"
done
git -C "$A" reset -q --hard "$OLD"; git -C "$A" checkout -q --detach
t "start checkout: OLD but detached HEAD -> STOP (not main)" cs_no "is on 'HEAD', not main"
git -C "$A" checkout -q main
: > "$A/untracked-d4-rehearsal"
t "start checkout: OLD with an untracked file -> STOP (not clean), no PASS" cs_no "is not clean"
t "  ... the untracked file is still there (nothing was cleaned)" test -e "$A/untracked-d4-rehearsal"
rm -f "$A/untracked-d4-rehearsal"
cp "$A/.git/index" "$W/index.saved"; printf 'GARBAGE-NOT-AN-INDEX' > "$A/.git/index"
gs_fails_empty() { local o rc; o=$(git -C "$A" status --porcelain --untracked-files=all 2> /dev/null) && rc=0 || rc=$?; echo "  git status --porcelain with a corrupt index: exit $rc, stdout ${#o} bytes"; [ "$rc" != 0 ] && [ -z "$o" ]; }
t "fixture: with a corrupt index git status FAILS with EMPTY stdout" gs_fails_empty
t "fixture: the OLD masked test [ -z \"\$(git status --porcelain)\" ] wrongly PASSES on it (the defect finding (a) names)" bash -c "cd '$A' && [ -z \"\$(git status --porcelain 2>/dev/null)\" ]"
t "start checkout with the corrupt index -> STOP 'git status failed', no PASS" cs_no "STOP git status failed in $A"
cp "$W/index.saved" "$A/.git/index"; git -C "$A" reset -q --hard "$CAND"; cp "$A/.git/index" "$W/index.saved"; printf 'GARBAGE-NOT-AN-INDEX' > "$A/.git/index"
t "r1_at_cand with the corrupt index at CAND -> STOP 'git status failed', no PASS" ac_no "STOP git status failed in $A"
cp "$W/index.saved" "$A/.git/index"; git -C "$A" reset -q --hard "$CAND"
t "r1_at_cand: clean CAND -> PASS" ac_ok
printf '\n// d4 dirt\n' >> "$A/deploy/release.mjs"
t "r1_at_cand: CAND with a dirty tracked file -> STOP not clean" ac_no "is not clean"
git -C "$A" checkout -q -- deploy/release.mjs; git -C "$A" reset -q --hard "$OLD"
t "r1_at_cand: OLD -> STOP not CAND" ac_no "is not CAND $CAND"
sdt() { ( r1_sitting_date "$1" ) 2>&1; }
sd_no() { local o rc; o=$(sdt "$1"); rc=$?; echo "  r1_sitting_date '$1' -> rc=$rc: $o"; [ "$rc" = 1 ] && grep -qF -- "$2" <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
TODAY=$(TZ=Australia/Melbourne date +%F); YDAY=$(TZ=Australia/Melbourne date -d 'yesterday 12:00' +%F); ZN=$(TZ=Australia/Melbourne date +%Z)
t "sitting date PENDING -> STOP"                       sd_no PENDING 'STOP sitting date PENDING'
t "sitting date 2026-13-01 -> STOP (not a date)"       sd_no 2026-13-01 'is not YYYY-MM-DD'
t "sitting date $YDAY (yesterday, Melbourne) -> STOP"  sd_no "$YDAY" "STOP today is $TODAY"
if [ "$ZN" = AEDT ] || [ "$ZN" = AEST ]; then
  sd_ok() { local o rc; o=$(sdt "$TODAY"); rc=$?; echo "  r1_sitting_date '$TODAY' -> rc=$rc: $o"; [ "$rc" = 0 ] && grep -qx "PASS sitting date $TODAY = today (Australia/Melbourne, $ZN)" <<< "$o"; }
  t "sitting date $TODAY (today, Melbourne, $ZN) -> PASS" sd_ok
else sk "sitting date today -> PASS: this host has no Australia/Melbourne zone data (zone '$ZN')"; fi
sd_nozone() { local o rc; mkdir -p "$W/nozone"; o=$( ( export TZDIR=$W/nozone; r1_sitting_date "$TODAY" ) 2>&1 ); rc=$?; echo "  r1_sitting_date with TZDIR empty -> rc=$rc: $o"; [ "$rc" = 1 ] && grep -q 'no Australia/Melbourne zone data' <<< "$o"; }
t "sitting date today with NO zone data (TZDIR empty) -> STOP, never a silent UTC reading" sd_nozone
# DATED PACKET: the SHIPPED sitting date SL through r1_sitting_date, on the real clock and under the fake clock (library level; the whole-script runs are d4p4's op-clock).
if [ $DATED = 1 ]; then
  t "DATED: the shipped sitting date $SL on the REAL clock (today $TODAY) -> STOP 'STOP today is $TODAY (Australia/Melbourne), not the approved sitting date $SL'" sd_no "$SL" "STOP today is $TODAY (Australia/Melbourne), not the approved sitting date $SL; nothing was read or changed"
  if [ "$ZN" = AEDT ] || [ "$ZN" = AEST ]; then
    SLZ=$(TZ=Australia/Melbourne date -d "$SL 12:00" +%Z); SLM=$(dshift "$SL" -1); SLP=$(dshift "$SL" 1)
    t "DATED: the day before ($SLM) and the day after ($SLP) the sitting date $SL are the neighbouring calendar dates (plain arithmetic agrees; neither is $SL)" bash -c "[ '$SLP' = '$(nextday_awk "$SL")' ] && [ '$(nextday_awk "$SLM")' = '$SL' ] && [ '$SLM' != '$SL' ] && [ '$SLP' != '$SL' ] && [ '$SLM' != '$SLP' ]"
    sd_fpass() { local o rc; o=$(atclock "$1" sdt "$SL"); rc=$?; echo "  [clock $1] r1_sitting_date '$SL' -> rc=$rc: $o"; [ "$rc" = 0 ] && grep -qx "PASS sitting date $SL = today (Australia/Melbourne, $SLZ)" <<< "$o"; }
    sd_fstop() { local o rc d; d=$(TZ=Australia/Melbourne date -d "@$(( $1 / 1000 ))" +%F); o=$(atclock "$1" sdt "$SL"); rc=$?; echo "  [clock $1] r1_sitting_date '$SL' -> rc=$rc: $o"
      [ "$rc" = 1 ] && grep -qF "STOP today is $d (Australia/Melbourne), not the approved sitting date $SL; nothing was read or changed" <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
    t "DATED: fake clock $SL 10:45:00 -> PASS sitting date $SL = today (Australia/Melbourne, $SLZ)"     sd_fpass "$(fkms "$SL 10:45:00" 0)"
    t "DATED: fake clock $SL 00:00:00.000 (the first instant of the day) -> PASS"                       sd_fpass "$(fkms "$SL 00:00:00" 0)"
    t "DATED: fake clock $SL 23:59:59.999 (the last instant of the day) -> PASS"                        sd_fpass "$(fkms "$SL 23:59:59" 999)"
    t "DATED: fake clock $SLM 23:59:59.000 (the second before the day starts) -> STOP"                  sd_fstop "$(fkms "$SLM 23:59:59" 0)"
    t "DATED: fake clock $SLM 23:59:59.999 (the millisecond before the day starts) -> STOP"             sd_fstop "$(fkms "$SLM 23:59:59" 999)"
    t "DATED: fake clock $SLM 10:45:00 (the day before) -> STOP"                                        sd_fstop "$(fkms "$SLM 10:45:00" 0)"
    t "DATED: fake clock $SLP 00:00:00.000 (the first instant of the day after) -> STOP"                sd_fstop "$(fkms "$SLP 00:00:00" 0)"
    t "DATED: fake clock $SLP 10:45:00 (the day after) -> STOP"                                         sd_fstop "$(fkms "$SLP 10:45:00" 0)"
  else sk "DATED: fake-clock sitting-date checks: this host has no Australia/Melbourne zone data (zone '$ZN')"; fi
fi
# r1_bind_tools (finding (b)): CAND's bytes from the object database, whatever the working tree holds. TMPDIR is private here.
mkdir -p "$W/tt"
git -C "$A" reset -q --hard "$OLD"; printf 'console.log("DRIFTED-TOOL-RAN"); process.exit(97);\n' > "$A/deploy/release.mjs"; : > "$A/untracked-drift"; ln -s "$NM" "$A/node_modules"; : > "$A/.env"
bt_drift() { local o rc tb p bad=0
  o=$(export TMPDIR=$W/tt; r1_bind_tools "$A" && echo "TB=$R1_TB"); rc=$?; echo "$o" | sed 's/^/    | /'; tb=$(sed -n 's/^TB=//p' <<< "$o")
  [ "$rc" = 0 ] && grep -q '^TOOLS BOUND ' <<< "$o" && [[ $tb == "$W/tt/r1-tools."* ]] && [ -d "$tb" ] || return 1
  for p in deploy/release.mjs tools/build/env-in-standalone.mjs deploy/post-install-check.sh tools/maintenance/revalidate-season.ts src/lib/acquisition/season-revalidation.ts tsconfig.json package.json; do
    cmp -s "$tb/$p" <(git -C "$A" show "$CAND:$p") || { echo "  $p differs from CAND"; bad=1; }; done
  [ "$(readlink "$tb/.env")" = "$A/.env" ] && [ "$(readlink "$tb/node_modules")" = "$A/node_modules" ] || bad=1
  [ "$("$NODE" "$A/deploy/release.mjs" 2>&1)" = DRIFTED-TOOL-RAN ] || { echo "  the drift fixture is not effective"; bad=1; }
  "$NODE" "$tb/deploy/release.mjs" verify "$SERVE_ID" --root "$W/no-such-root" > "$W/bt-run.txt" 2>&1; ! grep -q DRIFTED-TOOL-RAN "$W/bt-run.txt" || bad=1
  rm -rf -- "$tb"; [ "$bad" = 0 ]; }
t "r1_bind_tools on a DRIFTED checkout (HEAD OLD, release.mjs replaced by a stub, untracked file): binds CAND's seven files byte-for-byte, links .env and node_modules, and its release.mjs is CAND's, not the stub" bt_drift
bt_no() { local want=$1 o rc; shift; o=$( ( export TMPDIR=$W/tt; "$@" ) 2>&1 ); rc=$?; echo "  -> rc=$rc: $o"; [ "$rc" = 1 ] && grep -qF -- "$want" <<< "$o" && ! grep -q '^TOOLS BOUND' <<< "$o" && [ -z "$(ls -A "$W/tt")" ]; }
git init -q "$W/empty"
t "r1_bind_tools on a repository without CAND -> STOP, nothing bound, no directory left" bt_no "is not in $W/empty's object database" r1_bind_tools "$W/empty"
bt_badpin() { local alt; alt=$(sed '1s/^0/1/;t;1s/^1/0/;t;1s/^./0/' <<< "$R1_TOOLS_PINS"); [ "$alt" != "$R1_TOOLS_PINS" ] && [ "$(sed -n 1p <<< "$alt" | cut -c1-64 | grep -cE '^[0-9a-f]{64}$')" = 1 ] || return 1; R1_TOOLS_PINS=$alt; r1_bind_tools "$A"; }   # CAND-M: the first pin (release.mjs 06d79995...) no longer starts with 9, so the old sed was a no-op; this one flips the first hex digit and asserts the pins differ (never vacuous)
t "r1_bind_tools with one pin altered -> STOP 'differs from its pin', the private directory removed" bt_no 'differs from its pin' bt_badpin
git -C "$A" checkout -q -- deploy/release.mjs; rm -f "$A/untracked-drift" "$A/node_modules" "$A/.env"

echo "-- C. sandbox releases with the REAL supervisor blobs (CAND's own release.mjs hashes them)"
mkdir -p "$W/candtree" "$W/oldtree"
git -C "$CHK" archive "$CAND" deploy/release.mjs tools/build/env-in-standalone.mjs | tar -x -C "$W/candtree"
git -C "$CHK" archive "$OLD" deploy/release.mjs tools/build/env-in-standalone.mjs | tar -x -C "$W/oldtree"
CREL=$W/candtree/deploy/release.mjs; OREL=$W/oldtree/deploy/release.mjs
t "CAND deploy/release.mjs is blob $CAND_RELEASE_BLOB (has --access-hold and --not-after)" bash -c "[ \"\$(git -C '$CHK' rev-parse $CAND:deploy/release.mjs)\" = $CAND_RELEASE_BLOB ] && [ \"\$(git hash-object --no-filters '$CREL')\" = $CAND_RELEASE_BLOB ]"
t "OLD deploy/release.mjs is blob $OLD_RELEASE_BLOB (predates --access-hold)" bash -c "[ \"\$(git -C '$CHK' rev-parse $OLD:deploy/release.mjs)\" = $OLD_RELEASE_BLOB ] && [ \"\$(git hash-object --no-filters '$OREL')\" = $OLD_RELEASE_BLOB ]"
mk() { local id=$1 rev=$2 bid=$3 d=$ROOT/releases/$1
  mkdir -p "$d/deploy" "$d/.next/standalone/.next" && git -C "$CHK" show "$rev:deploy/server-cluster.mjs" > "$d/deploy/server-cluster.mjs" \
  && cp "$H/stub-server.cjs" "$d/.next/standalone/server.js" && printf '%s' "$bid" > "$d/.next/standalone/.next/BUILD_ID" \
  && "$NODE" "$H/make-release.mjs" "$W/candtree" "$d" "$id" "$rev" "$bid"; }
mkdir -p "$ROOT/releases"; mk "$PREV_ID" "$PREVC" "$PREV_B"; mk "$SERVE_ID" "$SERVE" "$SERVE_B"; mk "$NEW" "$CAND" "$NEWB"; mk "$DECOY" "$OLD" "$DECOYB"
ln -s "releases/$SERVE_ID" "$ROOT/current"; ln -s "releases/$PREV_ID" "$ROOT/previous"
t "7d92042f release supervisor = pinned $SUP_OLD and in its MANIFEST" release_pins "$ROOT/releases/$SERVE_ID" "$SERVE" "$SUP_OLD"
t "CAND release supervisor = pinned $SUP_NEW and in its MANIFEST (P3b rule)" release_pins "$ROOT/releases/$NEW" "$CAND" "$SUP_NEW"
t "the stale 17822b29 decoy carries the SAME supervisor bytes (one blob at OLD and CAND), so only its revision tells it apart" release_pins "$ROOT/releases/$DECOY" "$OLD" "$SUP_NEW"
tn "P3b rule on the stale decoy against CAND (revision 17822b29 is not CAND)" release_pins "$ROOT/releases/$DECOY" "$CAND" "$SUP_NEW"
cp -a "$ROOT/releases/$NEW" "$W/tamper" && printf '\n' >> "$W/tamper/deploy/server-cluster.mjs"
tn "P3b rule on a release whose supervisor changed by one byte" release_pins "$W/tamper" "$CAND" "$SUP_NEW"
tn "P3b rule on the right bytes but the wrong revision (SERVE)" release_pins "$ROOT/releases/$NEW" "$SERVE" "$SUP_NEW"
tn "P3b rule on the 7d92042f release against CAND and the new supervisor pin" release_pins "$ROOT/releases/$SERVE_ID" "$CAND" "$SUP_NEW"
t "release.mjs verify $NEW (CAND's tool, sandbox root)" "$NODE" "$CREL" verify "$NEW" --root "$ROOT"
t "release.mjs verify $DECOY (a well-formed release: only the P3b/P4 patterns and the revision refuse it)" "$NODE" "$CREL" verify "$DECOY" --root "$ROOT"

echo "-- D. systemd user unit with the production shape"
mkdir -p "$UD/$UNIT.service.d"; UNIT_MINE=1
printf '%s\n' '[Unit]' 'Description=AFLDB D4 rehearsal (disposable)' '[Service]' 'Type=simple' "WorkingDirectory=$CHK" "EnvironmentFile=$CHK/.env" \
  "ExecStart=$NODE deploy/server-cluster.mjs" 'Restart=no' > "$UD/$UNIT.service"
printf '%s\n' '[Service]' "WorkingDirectory=$ROOT/current" > "$UD/$UNIT.service.d/release-route.conf"
systemctl --user daemon-reload && systemctl --user start "$UNIT" && up || { echo "STOP unit did not come up"; journalctl --user -u "$UNIT" -n 20 --no-pager; exit 1; }
echo "serving line: $(serving_line)"
t "P1 route check: drop-in loaded, WorkingDirectory=<root>/current, relative ExecStart" service_route "$UNIT" "$ROOT" "$NODE"
t "P1 identity: primary in the 7d92042f release, supervisor d82f24c4, workers 1 and 2, names 1/1" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_OLD"
tn "P1 identity with the CAND supervisor pin" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_NEW"
t "supervisor log names the 7d92042f release" bash -c "[[ '$(serving_line)' == *\"serving build $SERVE_B release $SERVE_ID revision $SERVE\"* ]]"
t "raw-head baseline on the old build (records /brownlow/1897 = 200 as the ISSUE-367 live control)" rawhead_run "$CHK/.env" "$PORT" baseline "$W/bl.json" 1897 ""
cp "$W/bl.json" "$W/sunday.json"
p6ok() { local g; g=$(p6_tick "$CHK/.env" "$PORT"); echo "  tick: $g"; [ "$g" = 'health=200:ok seasons=200:title-ok brownlow=200:title-ok' ]; }
t "P6 tick on the old build" p6ok

echo "-- RH. raw head R2-012b (Astra r1): the shipped rawhead_run (sourced above) against a dedicated loopback stub that fails one check, while the old build serves"
# Baseline mode publishes the baseline path only from a PASSING sample (never over an existing file); a FAILED sample goes to
# <path minus .json>.FAILED-<UTC time>.json and the path stays free; check mode refuses a baseline whose pass is not true.
RHD=$W/rh; mkdir -p "$RHD"
printf '%s\n' 'AFLDB_SESSION_SECRET=FIXTURE-NOT-A-SECRET-rawhead-stub-0123456789abcdef' AFLDB_BETA_EPOCH=1 > "$RHD/rh.env"   # DEV FIXTURE env file
cat > "$RHD/stub.cjs" <<'JS'
// DEV FIXTURE stub: /brownlow/2026 carries a WRONG title (one failed check on purpose); everything else is what rawhead_run expects.
const http = require('node:http'), fs = require('node:fs');
const page = (title) => '<!doctype html><html><head><title>' + title + '</title><meta name="robots" content="noindex, nofollow"></head><body>stub</body></html>';
const srv = http.createServer((req, res) => {
  const u = req.url.split('?')[0]; let code = 200, body = '', type = 'text/html; charset=utf-8';
  if (u === '/brownlow/2026') body = page('WRONG TITLE (FIXTURE: this stub fails a check on purpose)');
  else if (u === '/seasons/2026') body = page('2026 AFL Season ' + String.fromCharCode(8212) + ' Ladder, Results &amp; Finals | AFLDB');
  else if (u === '/robots.txt') { body = 'User-agent: *\n'; type = 'text/plain'; }
  else { code = 404; body = page('Page not found | AFLDB'); }
  res.writeHead(code, { 'content-type': type }); res.end(body);
});
srv.listen(0, '127.0.0.1', () => fs.writeFileSync(process.argv[2], String(srv.address().port)));
JS
"$NODE" "$RHD/stub.cjs" "$RHD/stub.port" > "$RHD/stub.log" 2>&1 &
RHPID=$!
for i in $(seq 1 40); do [ -s "$RHD/stub.port" ] && break; sleep 0.25; done
RHP=$(cat "$RHD/stub.port" 2> /dev/null); echo "  dedicated raw-head stub: pid $RHPID on 127.0.0.1:${RHP:-none} (the service under test is on $PORT)"
rh_up() { [[ $RHP =~ ^[0-9]+$ ]] && [ "$RHP" != "$PORT" ] && kill -0 "$RHPID" 2> /dev/null; }
t "the dedicated stub is up on its own free port (not $PORT)" rh_up
rhr() { RHO=$(rawhead_run "$@" 2>&1); RHRC=$?; printf '%s\n' "$RHO" | grep -E '^(RAWHEAD|STOP)' | sed 's/^/    | /'; }
rh_good() { grep -q '"pass": true' "$W/bl.json"; }
t "fixture: the real baseline $W/bl.json (old build) is a passing one" rh_good
rh_a() { local f=$RHD/a.json fl; rhr "$RHD/rh.env" "$RHP" baseline "$f" none ""; fl=$(ls "$RHD"/a.FAILED-*.json 2> /dev/null)
  [ "$RHRC" = 1 ] && grep -q '^RAWHEAD RESULT baseline FAIL' <<< "$RHO" && [ ! -e "$f" ] && [ "$(grep -c . <<< "$fl")" = 1 ] && grep -q '"pass": false' "$fl" \
    && grep -qF "RAWHEAD DIAGNOSTIC $fl (the FAILED sample, kept for diagnosis; never a baseline); no baseline file was written" <<< "$RHO" \
    && ! grep -q 'RAWHEAD BASELINE WRITTEN' <<< "$RHO" && [ "$(ls -A "$RHD" | grep -c '^a\.')" = 1 ]; }
t "(a) a FAILING baseline into an empty path: exit 1, RAWHEAD RESULT baseline FAIL, NO baseline file, exactly one a.FAILED-*.json holding pass false, a RAWHEAD DIAGNOSTIC line" rh_a
cp "$W/bl.json" "$RHD/b.json"; RHBH=$(sha256sum < "$RHD/b.json")
rh_b() { local f=$RHD/b.json; rhr "$RHD/rh.env" "$RHP" baseline "$f" none ""
  [ "$RHRC" = 1 ] && grep -q '^RAWHEAD RESULT baseline FAIL' <<< "$RHO" && [ "$(sha256sum < "$f")" = "$RHBH" ] && [ "$(ls "$RHD"/b.FAILED-*.json | wc -l)" = 1 ] \
    && grep -q '"pass": false' "$RHD"/b.FAILED-*.json && grep -qF "the existing baseline $f is unchanged" <<< "$RHO" && ! grep -q 'RAWHEAD BASELINE WRITTEN' <<< "$RHO"; }
t "(b) a FAILING baseline run against an EXISTING valid baseline: exit 1, the existing file byte-identical (sha256), a separate b.FAILED-*.json, 'the existing baseline ... is unchanged'" rh_b
rh_c() { local f n0 n1; f=$(ls "$RHD"/a.FAILED-*.json); n0=$(ls -A "$RHD" | wc -l); rhr "$RHD/rh.env" "$RHP" check "$f" none ""; n1=$(ls -A "$RHD" | wc -l)
  [ "$RHRC" = 1 ] && grep -qF "STOP baseline file $f is not a passing baseline (pass=false)" <<< "$RHO" && ! grep -q '^RAWHEAD RESULT' <<< "$RHO" && [ "$n0" = "$n1" ]; }
t "(c) check mode reading the pass:false file: exit 1, 'is not a passing baseline (pass=false)', no result line, nothing written" rh_c
echo '{}' > "$RHD/nopass.json"
rh_c2() { rhr "$RHD/rh.env" "$RHP" check "$RHD/nopass.json" none ""; [ "$RHRC" = 1 ] && grep -qF "is not a passing baseline (pass=null)" <<< "$RHO" && ! grep -q '^RAWHEAD RESULT' <<< "$RHO"; }
t "(c2) check mode reading a baseline with no pass key: exit 1, 'is not a passing baseline (pass=null)'" rh_c2
rh_c4() { rhr "$RHD/rh.env" "$RHP" check "$RHD/absent.json" none ""; [ "$RHRC" = 1 ] && grep -qF "STOP baseline file $RHD/absent.json cannot be read as JSON (ENOENT)" <<< "$RHO" && ! grep -q '^RAWHEAD RESULT' <<< "$RHO" && ! grep -qE '^ +at |Error:' <<< "$RHO" && [ ! -e "$RHD/absent.json" ]; }
t "(c4) review A1-006: check mode with NO baseline file (row 4 failed, so none was written): exit 1, one STOP line naming ENOENT, no stack trace, nothing written" rh_c4
rh_c3() { rhr "$CHK/.env" "$PORT" check "$W/bl.json" none ""; [ "$RHRC" = 0 ] && grep -q '^RAWHEAD RESULT check PASS' <<< "$RHO" && ! grep -q 'is not a passing baseline' <<< "$RHO"; }
t "(c3) twin: check mode against the PASSING baseline $W/bl.json on the old build: exit 0, RAWHEAD RESULT check PASS" rh_c3
rh_d() { local f=$RHD/a.json; rhr "$CHK/.env" "$PORT" baseline "$f" 1897 ""
  [ "$RHRC" = 0 ] && grep -qF "RAWHEAD BASELINE WRITTEN $f (a passing sample)" <<< "$RHO" && grep -q '^RAWHEAD RESULT baseline PASS' <<< "$RHO" && grep -q '"pass": true' "$f" && [ "$(ls "$RHD"/a.FAILED-*.json | wc -l)" = 1 ]; }
t "(d) a PASSING baseline (the old build at $PORT) into the path the failed run left free: exit 0, RAWHEAD BASELINE WRITTEN, the file holds pass true, the earlier FAILED file kept" rh_d
RHAH=$(sha256sum < "$RHD/a.json"); RHAN=$(ls -A "$RHD" | wc -l)
rh_e() { local f=$RHD/a.json; rhr "$CHK/.env" "$PORT" baseline "$f" 1897 ""
  [ "$RHRC" = 1 ] && grep -qF "STOP baseline file $f already exists (kept unchanged; never overwritten)" <<< "$RHO" && ! grep -q 'RAWHEAD BASELINE WRITTEN' <<< "$RHO" && [ "$(sha256sum < "$f")" = "$RHAH" ] && [ "$(ls -A "$RHD" | wc -l)" = "$RHAN" ]; }
t "(e) twin: a second PASSING baseline into the same path: exit 1, 'already exists (kept unchanged; never overwritten)', the file byte-identical, no new file" rh_e
RHP_OLD=$RHP; kill "$RHPID" 2> /dev/null; wait "$RHPID" 2> /dev/null
t "the dedicated stub is stopped (process gone, port $RHP_OLD closed)" bash -c "! kill -0 $RHPID 2> /dev/null && ! (exec 3<>/dev/tcp/127.0.0.1/$RHP_OLD) 2> /dev/null"
RHPID=
# D4 amended (a): r1_service_state (the shipped function, sourced) against real user units; SC selects the user manager.
ssv() { ( SC="systemctl --user"; r1_service_state "$1" ) 2>&1; }
ss_ok() { local o rc; o=$(ssv "$1"); rc=$?; echo "  r1_service_state $1 -> rc=$rc: $o"; [ "$rc" = 0 ] && grep -qx "PASS $1 ActiveState active, NRestarts 0" <<< "$o"; }
ss_no() { local o rc; o=$(ssv "$1"); rc=$?; echo "  r1_service_state $1 -> rc=$rc: $o"; [ "$rc" = 1 ] && grep -q "^STOP $1 ActiveState=$2 NRestarts=$3: need active and 0" <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
t "service state: the running production-shaped unit (active, NRestarts 0) -> PASS" ss_ok "$UNIT"
printf '%s\n' '[Unit]' 'Description=AFLDB D4 rehearsal restart fixture (disposable)' '[Service]' 'Type=simple' 'ExecStart=/bin/sleep 600' 'Restart=always' 'RestartSec=1' > "$UD/$UNIT-svc.service"
systemctl --user daemon-reload && systemctl --user start "$UNIT-svc"; sleep 1
SVP=$(systemctl --user show "$UNIT-svc" -p MainPID --value); kill -9 "$SVP" 2> /dev/null
for i in $(seq 1 40); do sleep 0.25; [ "$(systemctl --user show "$UNIT-svc" -p NRestarts --value)" = 1 ] && [ "$(systemctl --user show "$UNIT-svc" -p ActiveState --value)" = active ] && break; done
echo "  restart fixture: killed $SVP; now $(systemctl --user show "$UNIT-svc" -p ActiveState -p NRestarts -p MainPID | tr '\n' ' ')"
t "service state: an automatically RESTARTED unit (active, NRestarts 1) -> STOP, no PASS" ss_no "$UNIT-svc" active 1
systemctl --user stop "$UNIT-svc"
t "service state: the stopped unit (inactive; NRestarts as systemd keeps it) -> STOP, no PASS" ss_no "$UNIT-svc" inactive "[0-9][0-9]*"
rm -f "$UD/$UNIT-svc.service"; systemctl --user daemon-reload; systemctl --user reset-failed "$UNIT-svc" 2> /dev/null
t "service state: a unit that does not exist (inactive) -> STOP, no PASS" ss_no "$UNIT-nonexistent" inactive 0

echo "-- E. P2: the real fast-forward in the disposable checkout (start OLD 17822b29, PREP = BASE, target exactly CAND)"
p2() { bash -c 'set -euo pipefail; export R1_LIB_ONLY=1; . "$1"; p2_checks "$2" "$3" || exit 1' _ "$S/r1-p2-ff.sh" "$1" "$2"; }   # review A1-003: called as the real caller calls it (errexit suspended inside)
p2_to_cand() { p2 "$CHK" "$BASE" && head_is "$CHK" "$CAND" && ! head_is "$CHK" "$BASE" && [ -z "$(git -C "$CHK" status --porcelain)" ]; }
p2_idem() { local o; o=$(p2 "$CHK" "$BASE"); echo "$o" | tail -n 3; grep -q 'NOTE start HEAD already CAND' <<< "$o" && head_is "$CHK" "$CAND"; }
p2_second() { head_is "$W/chk2" "$SERVE" && p2 "$W/chk2" "$BASE" && head_is "$W/chk2" "$CAND"; }
clean_and_at() { head_is "$CHK" "$1" && [ -z "$(git -C "$CHK" status --porcelain)" ]; }
dirty_and_at() { head_is "$CHK" "$1" && [ -n "$(git -C "$CHK" status --porcelain)" ]; }
tn "P2 with an unexpected origin/main pin (remote drift stop)" p2 "$CHK" 0123456789abcdef0123456789abcdef01234567
t "after the refusal the checkout is still OLD 17822b29" head_is "$CHK" "$OLD"
# Dated packet (2 Dec 2026), CAND5 re-pin (8 Dec), CAND-M re-pin (22 Dec): a STALE PREP is the previous main. origin main is now BASE = <T> (standing in for
# the reviewed main); the PREP of the dated packet, d28d7160, is a real ancestor of it, so only P2's drift refusal (unchanged) can stop it.
PRE7=d28d716007e681a3d13329fa27672fd068416b9c
p2_stale() { local o rc; o=$(p2 "$CHK" "$PRE7" 2>&1); rc=$?; printf '%s\n' "$o" | tail -n 2 | sed 's/^/    | /'
  [ "$rc" != 0 ] && grep -qF "STOP unexpected remote drift: origin/main is $BASE, the approved pin is $PRE7" <<< "$o" && ! grep -q '^PASS CAND is an ancestor' <<< "$o"; }
t "P2 given a STALE PREP (the previous main d28d7160, a real ancestor of origin main <T>): STOP unexpected remote drift, before the ancestry check" p2_stale
t "after the stale-PREP refusal the checkout is still OLD 17822b29 and clean" clean_and_at "$OLD"
git -C "$CHK" reset -q --hard "$BASE"
tn "P2 from a checkout at BASE = PREP = <T> (N6: BASE is never a start state)" p2 "$CHK" "$BASE"
t "after the N6 refusal HEAD is unchanged (still BASE) and the tree is clean" clean_and_at "$BASE"
git -C "$CHK" reset -q --hard "$SUPC"
tn "P2 from a checkout at the superseded CAND 18a018d6 (not in {SERVE, OLD, CAND})" p2 "$CHK" "$BASE"
t "after that refusal HEAD is unchanged (still 18a018d6) and the tree is clean" clean_and_at "$SUPC"
git -C "$CHK" reset -q --hard "$OLD"; cp "$CHK/.git/index" "$W/chk-index.saved"; printf 'GARBAGE-NOT-AN-INDEX' > "$CHK/.git/index"
p2_corrupt() { local o rc; o=$(p2 "$CHK" "$BASE" 2>&1); rc=$?; printf '%s\n' "$o" | tail -n 3 | sed 's/^/    | /'; [ "$rc" != 0 ] && grep -q 'STOP git status failed' <<< "$o" && ! grep -q '^PASS start checkout' <<< "$o"; }
t "P2 with a corrupt index (git status FAILS with empty stdout): STOP 'git status failed', no PASS, no merge" p2_corrupt
cp "$W/chk-index.saved" "$CHK/.git/index"
t "after it HEAD is still OLD and the restored checkout is clean" clean_and_at "$OLD"
git -C "$CHK" reset -q --hard "$OLD"
printf '\n# d4 rehearsal dirt\n' >> "$CHK/package.json"
tn "P2 with a dirty tracked file (N7)" p2 "$CHK" "$BASE"
t "after the N7 refusal HEAD is OLD and the dirt is still there (nothing was cleaned or merged)" dirty_and_at "$OLD"
git -C "$CHK" checkout -q -- package.json
t "the dirt is removed: the checkout is clean again at OLD" clean_and_at "$OLD"
git -C "$CHK" reset -q --hard "$TESTED"
tn "P2 from a checkout at TESTED 69538980 (not in {SERVE, OLD, CAND})" p2 "$CHK" "$BASE"
t "after the TESTED refusal HEAD is unchanged (still TESTED)" head_is "$CHK" "$TESTED"
git -C "$CHK" reset -q --hard "$OLD"
t "P2 checks, every pin and --ff-only from OLD with PREP = BASE: HEAD is exactly CAND (not BASE), clean" p2_to_cand
t "P2 re-run is idempotent (no merge)" p2_idem
git clone -q -b main "$W/origin.git" "$W/chk2" && git -C "$W/chk2" reset -q --hard "$SERVE"
t "a SECOND disposable checkout reset to SERVE 7d92042f: p2_checks PASS and fast-forward to exactly CAND" p2_second
t "the checkout's deploy/release.mjs is now CAND's blob and equals the exported copy" bash -c "[ \"\$(git hash-object --no-filters '$CHK/deploy/release.mjs')\" = $CAND_RELEASE_BLOB ] && cmp -s '$CHK/deploy/release.mjs' '$CREL'"
t "release.mjs verify $NEW from the checkout at CAND" "$NODE" "$CHK/deploy/release.mjs" verify "$NEW" --root "$ROOT"
ln -s "$NM" "$CHK/node_modules"
# Production's node_modules is a real directory, ignored by .gitignore's `node_modules/`; that pattern matches directories only, so
# this fixture SYMLINK would show as untracked (run d4reh5). Exclude it locally so the checkout's clean state matches production's.
echo /node_modules >> "$CHK/.git/info/exclude"
RV=$(cd "$CHK" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1); RC=$?; echo "$RV" | tail -n 2
t "CAND revalidate CLI against the old-build cluster: 2/2, ordinals 1 and 2" revalidate_ordinals "$RV" "$RC" 2026

echo "-- E2. CAND-M P2 class rule, blob pins and drop-in rule: negatives on fixture commits, through a copy of r1-p2-ff.sh that differs from the shipped file ONLY in its CAND, DELTA and DELTA_EXEC literals (and, in the drop-in cases, one blob-pin literal): the diff is asserted every time"
FX=$W/fx.git; FXC=$W/fxc; FXD=$W/fxsrc
git clone -q --bare "$W/origin.git" "$FX" && git clone -q -b main "$FX" "$FXC" && mkdir -p "$FXD" || { echo "STOP fixture repositories"; exit 1; }
fxc_commit() { # BASE-COMMIT MESSAGE [PATH=SOURCE-FILE ...] (SOURCE-FILE '-' deletes PATH): prints a new fixture commit (an object in $FX, a child of BASE; never pushed anywhere)
  local base=$1 msg=$2 x spec p src b m tr; shift 2; x=$(mktemp -u "$W/fxidx.XXXXXX")
  GIT_INDEX_FILE=$x git -C "$FX" read-tree "$base" || return 1
  for spec in "$@"; do p=${spec%%=*}; src=${spec#*=}
    if [ "$src" = - ]; then GIT_INDEX_FILE=$x git -C "$FX" update-index --force-remove -- "$p" || return 1; continue; fi
    m=$(git -C "$FX" ls-tree "$base" -- "$p" | cut -d' ' -f1); m=${m:-100644}
    b=$(git -C "$FX" hash-object -w -- "$src") && GIT_INDEX_FILE=$x git -C "$FX" update-index --add --cacheinfo "$m,$b,$p" || return 1
  done
  tr=$(GIT_INDEX_FILE=$x git -C "$FX" write-tree) && rm -f "$x" && git -C "$FX" -c user.name=d4-rehearsal -c user.email=d4@invalid commit-tree "$tr" -p "$base" -m "FIXTURE: $msg (never pushed)"
}
fxf() { git -C "$FX" cat-file blob "$1:$2" > "$FXD/$3"; }   # REV:PATH -> file
P2D=deploy/afldb.service.d/release-route.conf; P2M=src/db/migrations/119_draftguru_gate_app_read.sql
printf '%s\n' '-- FIXTURE: a sixth class path' > "$FXD/mig120.sql"
fxf "$CAND" deploy/afldb.service afldb.service; printf '# FIXTURE: an edit to the unit file\n' >> "$FXD/afldb.service"
fxf "$SERVE" next.config.ts next.config.serve
fxf "$CAND" package.json package.json; printf '\n' >> "$FXD/package.json"
fxf "$CAND" "$P2M" mig119; printf '\n' >> "$FXD/mig119"
fxf "$CAND" "$P2D" dropin; cp "$FXD/dropin" "$FXD/dropin.noncomment"; printf 'Environment=AFLDB_FIXTURE=1\n' >> "$FXD/dropin.noncomment"
cp "$FXD/dropin" "$FXD/dropin.comment"; printf '# FIXTURE: a comment-only change\n' >> "$FXD/dropin.comment"
F0=$(fxc_commit "$CAND" "same tree as CAND-M (the control)")
F1=$(fxc_commit "$CAND" "sixth class path: an added migration 120" "src/db/migrations/120_fixture_sixth.sql=$FXD/mig120.sql")
F2=$(fxc_commit "$CAND" "sixth class path: deploy/afldb.service edited" "deploy/afldb.service=$FXD/afldb.service")
F3=$(fxc_commit "$CAND" "a class path missing: next.config.ts back at SERVE's blob" "next.config.ts=$FXD/next.config.serve")
F4=$(fxc_commit "$CAND" "an altered pinned blob: package.json plus a newline" "package.json=$FXD/package.json")
F4b=$(fxc_commit "$CAND" "an altered pinned blob: migration 119 plus a newline" "$P2M=$FXD/mig119")
F5=$(fxc_commit "$CAND" "drop-in with a NON-comment change" "$P2D=$FXD/dropin.noncomment")
F5b=$(fxc_commit "$CAND" "drop-in with a comment-only change" "$P2D=$FXD/dropin.comment")
fxok() { [[ $F0 =~ ^[0-9a-f]{40}$ && $F1 =~ ^[0-9a-f]{40}$ && $F2 =~ ^[0-9a-f]{40}$ && $F3 =~ ^[0-9a-f]{40}$ && $F4 =~ ^[0-9a-f]{40}$ && $F4b =~ ^[0-9a-f]{40}$ && $F5 =~ ^[0-9a-f]{40}$ && $F5b =~ ^[0-9a-f]{40}$ ]] \
  && [ "$(git -C "$FX" rev-parse "$F0^{tree}")" = "$(git -C "$FX" rev-parse "$CAND^{tree}")" ] && [ "$(git -C "$FX" diff --name-only "$CAND" "$F1" | tr '\n' ' ')" = 'src/db/migrations/120_fixture_sixth.sql ' ] \
  && [ "$(git -C "$FX" diff --name-only "$CAND" "$F3" | tr '\n' ' ')" = 'next.config.ts ' ] && [ "$(git -C "$FX" diff --name-only "$CAND" "$F5" | tr '\n' ' ')" = "$P2D " ]; }
t "P2 fixture commits (children of CAND-M in a private bare repository): F0 has CAND-M's tree; F1 adds one file, F3 changes next.config.ts only, F5 changes the drop-in only" fxok
p2f() { # LABEL FIXTURE DROPIN-SHA|- EXPECTED-RC EXPECTED-HEAD PATTERN... ('!' prefix: must NOT appear): the patched copy, as the real caller runs p2_checks, on a clone whose origin/main is FIXTURE
  local lab=$1 FC=$2 dsha=$3 erc=$4 ehead=$5 cp=$W/p2f-$1.sh D DN DE o rc pat dl nl nr; shift 5
  local -a sa
  D=$(git -C "$FX" -c core.quotepath=true diff --raw --no-abbrev --no-renames "$SERVE" "$FC") || return 1
  DN=$(printf '%s\n' "$D" | sha256sum | cut -c1-64); DE=$(printf '%s\n' "$D" | awk -F'\t' -v r='^(docs/|documentation/|issues/|[^/]+[.]md$)' '$2 !~ r' | sha256sum | cut -c1-64)
  sa=(-e "s/ CAND=$CAND TESTED=/ CAND=$FC TESTED=/" -e "s/^  local DELTA=[0-9a-f]\{64\}/  local DELTA=$DN/" -e "s/^  local DELTA_EXEC=[0-9a-f]\{64\}/  local DELTA_EXEC=$DE/")
  [ "$dsha" = - ] || sa+=(-e "s/\"f2e0672f15f9dc7b1ddb4e75352d8ca870763108ba1a2799c95e5b330ab7f361  deploy/\"$dsha  deploy/")
  sed "${sa[@]}" "$S/r1-p2-ff.sh" > "$cp" || return 1
  dl=$(diff "$S/r1-p2-ff.sh" "$cp" || true); nl=$(grep -c '^<' <<< "$dl" || true); nr=$(grep -c '^>' <<< "$dl" || true)
  echo "  [$lab] fixture $FC: the patched copy differs from the shipped r1-p2-ff.sh in $nl line(s) (replaced by $nr), only CAND, DELTA, DELTA_EXEC$([ "$dsha" = - ] || echo ' and the drop-in pin') literals"
  [ "$nl" = "$nr" ] && [ "$nl" -ge 1 ] && grep -q "^>   local SERVE=.* CAND=$FC TESTED=" <<< "$dl" \
    && ! grep '^>' <<< "$dl" | grep -vqE "^>   local SERVE=.* CAND=$FC TESTED=|^>   local DELTA=[0-9a-f]{64}|^>   local DELTA_EXEC=[0-9a-f]{64}|^>[[:space:]]+for pin in \"[0-9a-f]{64}  deploy/afldb[.]service[.]d/release-route[.]conf\"" || { echo "  the patch is not confined to the pin literals"; return 1; }
  git -C "$FX" update-ref refs/heads/main "$FC" && git -C "$FXC" reset -q --hard "$SERVE" && git -C "$FXC" clean -qfd || return 1
  o=$(bash -c 'set -euo pipefail; export R1_LIB_ONLY=1; . "$1"; p2_checks "$2" "$3" || exit 1' _ "$cp" "$FXC" "$FC" 2>&1); rc=$?
  printf '%s\n' "$o" | grep -E '^(STOP|PASS|  [AM]	)' | tail -n 4 | cut -c1-230 | sed 's/^/    | /'
  [ "$rc" = "$erc" ] || { echo "  rc $rc, expected $erc"; return 1; }
  for pat in "$@"; do
    case $pat in '!'*) ! grep -qF -- "${pat#!}" <<< "$o" || { echo "  must not appear: ${pat#!}"; return 1; };; *) grep -qF -- "$pat" <<< "$o" || { echo "  missing: $pat"; return 1; };; esac
  done
  [ "$(git -C "$FXC" rev-parse HEAD)" = "$ehead" ] && ! grep -q 'STOP unexpected remote drift' <<< "$o"
}
CLS='STOP the migration, dependency, Next config, unit and drop-in changes SERVE..CAND are not exactly the five pinned name-status lines'
t "P2 CONTROL: a fixture commit with CAND-M's own tree through the patched copy (only the CAND literal differs): every check passes, HEAD is fast-forwarded to the fixture (the mechanism is sound)" \
  p2f control "$F0" - 0 "$F0" 'PASS the migration, dependency, Next config, unit and drop-in changes SERVE..CAND are exactly the five pinned name-status lines' 'PASS application tree of CAND = pinned' '!STOP'
t "P2 refuses a SIXTH class path (an added src/db/migrations/120_fixture_sixth.sql): the class STOP prints it, it passed the DELTA pins first, HEAD stays SERVE" \
  p2f sixth-added "$F1" - 1 "$SERVE" "$CLS" $'A\tsrc/db/migrations/120_fixture_sixth.sql' '!STOP 7d92042f..CAND raw delta differs' '!STOP non-records delta differs' '!PASS the migration, dependency'
t "P2 refuses a SIXTH class path (deploy/afldb.service edited): the class STOP prints M deploy/afldb.service, HEAD stays SERVE" \
  p2f sixth-unit "$F2" - 1 "$SERVE" "$CLS" $'M\tdeploy/afldb.service' '!STOP 7d92042f..CAND raw delta differs'
t "P2 refuses a MISSING class path (next.config.ts at SERVE's blob, so only four of the five lines): the class STOP's found list has no next.config.ts line, HEAD stays SERVE" \
  p2f missing "$F3" - 1 "$SERVE" "$CLS" '!STOP 7d92042f..CAND raw delta differs' $'!  M\tnext.config.ts'
t "P2 refuses ONE ALTERED pinned blob (package.json plus a newline; the class is still the five lines): STOP 'package.json at CAND differs from the pinned sha256 a80915f4', the earlier pins passed, HEAD stays SERVE" \
  p2f blob-pkg "$F4" - 1 "$SERVE" 'PASS the migration, dependency, Next config, unit and drop-in changes SERVE..CAND are exactly the five pinned name-status lines' 'PASS next.config.ts at CAND = pinned' 'STOP package.json at CAND differs from the pinned sha256 a80915f43dab33996fc0c9ad56a085265508ca25234a9b800d3fad7179d365d4'
t "P2 refuses ONE ALTERED pinned blob (migration 119 plus a newline): STOP '$P2M at CAND differs from the pinned sha256 506dc73e', HEAD stays SERVE" \
  p2f blob-mig "$F4b" - 1 "$SERVE" "STOP $P2M at CAND differs from the pinned sha256 506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a"
t "P2 refuses a drop-in with a NON-comment change when its blob pin is NOT updated: STOP '$P2D at CAND differs from the pinned sha256 f2e0672f'" \
  p2f dropin-pin "$F5" - 1 "$SERVE" "STOP $P2D at CAND differs from the pinned sha256 f2e0672f15f9dc7b1ddb4e75352d8ca870763108ba1a2799c95e5b330ab7f361"
DNC=$(sha256sum < "$FXD/dropin.noncomment" | cut -c1-64); DCO=$(sha256sum < "$FXD/dropin.comment" | cut -c1-64)
t "P2 refuses a drop-in with a NON-comment change EVEN WITH its blob pin updated (the pin literal patched, the diff asserted): the pin passes, then STOP 'the non-comment lines differ between SERVE and CAND (or are empty)'" \
  p2f dropin-noncomment "$F5" "$DNC" 1 "$SERVE" "PASS $P2D at CAND = pinned sha256 ${DNC:0:16}" "STOP the drop-in's non-comment lines differ between SERVE and CAND (or are empty): the change is not comment-only" '!PASS deploy/afldb.service.d/release-route.conf: the non-comment lines are equal'
t "P2 POSITIVE for the drop-in rule: a comment-only drop-in change (blob pin patched) passes the non-comment equality ('PASS ... non-comment lines are equal at SERVE and CAND'), HEAD stays SERVE, and the run stops only later, at the NEW_DELTA pin" \
  p2f dropin-comment "$F5b" "$DCO" 1 "$SERVE" "PASS $P2D at CAND = pinned sha256 ${DCO:0:16}" 'PASS deploy/afldb.service.d/release-route.conf: the non-comment lines are equal at SERVE and CAND' 'STOP a21eeb05..CAND non-records delta differs from the pinned'
git -C "$FX" update-ref refs/heads/main "$BASE"

echo "-- E3. CAND-M P1 (the .env AFLDB_SITE_DESIGN count and the serving release.json migrationHead) and P3 (the site-design input check): the shipped lines cut out and evaluated against fixtures (the whole scripts refuse off afldb-prod)"
P1S=$S/r1-p1-precheck.sh; P3F=$S/r1-p3-build.sh
one() { [ "$(printf '%s\n' "$1" | grep -c .)" = 1 ]; }
MHA=$(grep -E '^MH=\$\("\$N" -e ' "$P1S"); MHB=$(grep -E '^\[ "\$MH" = 118_fixtures_unconfirmed_participants[.]sql \] \|\|' "$P1S"); MHC=$(grep -E '^echo "PASS release[.]json migrationHead = 118_fixtures' "$P1S")
ENA=$(grep -E '^\[ "\$\(grep -c .\^AFLDB_SITE_DESIGN. [.]env' "$P1S"); ENB=$(grep -E '^echo "PASS [.]env holds no AFLDB_SITE_DESIGN line' "$P1S")
P3A=$(grep -E '^SD=\$\(npx --no-install tsx tools/build/resolve-site-design[.]ts --check\)' "$P3F"); P3B=$(grep -E '^\[ "\$SDRC" = 0 \] && \[ "\$SD" = ' "$P3F"); P3C=$(grep -E "^echo \"PASS the build's site design resolves to classic" "$P3F")
extracted() { one "$MHA" && one "$MHB" && one "$MHC" && one "$ENA" && one "$ENB" && one "$P3A" && one "$P3B" && one "$P3C"; }
t "P1 and P3: each shipped line under test was found exactly once (MH read, MH compare, MH PASS; .env count and its PASS; the resolver call, its compare and its PASS): an empty extraction can never pass" extracted
echo "  extracted P1: ${MHB:0:110} | ${ENA:0:90}"; echo "  extracted P3: ${P3A:0:120}"
P1F=$W/p1fx; mkdir -p "$P1F"
p1_rel() { mkdir -p "$P1F/$1"; printf '%s\n' "$2" > "$P1F/$1/release.json"; }
p1_rel mh118 '{"migrationHead":"118_fixtures_unconfirmed_participants.sql"}'; p1_rel mh119 '{"migrationHead":"119_draftguru_gate_app_read.sql"}'; p1_rel mh117 '{"migrationHead":"117_other.sql"}'
p1_rel mhabsent '{"revision":"x"}'; p1_rel mhnum '{"migrationHead":118}'; p1_rel mhnull '{"migrationHead":null}'
p1_mh() { ( cd "$P1F" && N=$NODE; REL=$P1F/$1; eval "$MHA"; eval "$MHB"; eval "$MHC" ) 2>&1; }
p1_mh_ok() { local o rc; o=$(p1_mh "$1"); rc=$?; echo "  [$1] rc=$rc: $(tail -n 1 <<< "$o" | cut -c1-150)"; [ "$rc" = 0 ] && grep -q '^PASS release.json migrationHead = 118_fixtures_unconfirmed_participants.sql' <<< "$o"; }
p1_mh_no() { local o rc; o=$(p1_mh "$1"); rc=$?; echo "  [$1] rc=$rc: $(tail -n 1 <<< "$o" | cut -c1-200)"; [ "$rc" = 1 ] && grep -qF "STOP the serving release.json migrationHead is '$2', not 118_fixtures_unconfirmed_participants.sql" <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
t "P1 POSITIVE: a serving release.json with migrationHead 118_fixtures_unconfirmed_participants.sql -> PASS" p1_mh_ok mh118
t "P1 refuses a serving migrationHead of 119_draftguru_gate_app_read.sql (exit 1, the STOP names it, no PASS)" p1_mh_no mh119 119_draftguru_gate_app_read.sql
t "P1 refuses another migrationHead (117_other.sql)" p1_mh_no mh117 117_other.sql
t "P1 refuses a release.json with NO migrationHead (reported as 'absent')" p1_mh_no mhabsent absent
t "P1 refuses a NON-STRING migrationHead (the number 118) as 'absent'" p1_mh_no mhnum absent
t "P1 refuses a null migrationHead as 'absent'" p1_mh_no mhnull absent
mkdir -p "$P1F/envok" "$P1F/envdesign" "$P1F/envprefix" "$P1F/envcomment"
printf '%s\n' 'PORT=3272' 'AFLDB_OWNER_DATABASE_URL=x' > "$P1F/envok/.env"; printf '%s\n' 'PORT=3272' 'AFLDB_SITE_DESIGN=classic' > "$P1F/envdesign/.env"
printf '%s\n' 'PORT=3272' 'AFLDB_SITE_DESIGN_FALLBACK=1' > "$P1F/envprefix/.env"; printf '%s\n' 'PORT=3272' '# AFLDB_SITE_DESIGN=footy-record (commented out)' > "$P1F/envcomment/.env"
p1_env() { ( cd "$P1F/$1" && eval "$ENA"; eval "$ENB" ) 2>&1; }
p1_env_ok() { local o rc; o=$(p1_env "$1"); rc=$?; echo "  [$1] rc=$rc: $o" | cut -c1-200; [ "$rc" = 0 ] && grep -qx 'PASS .env holds no AFLDB_SITE_DESIGN line (count 0; the build resolves the design from the database)' <<< "$o"; }
p1_env_no() { local o rc; o=$(p1_env "$1"); rc=$?; echo "  [$1] rc=$rc: $(cut -c1-150 <<< "$o")"; [ "$rc" = 1 ] && grep -qF 'STOP .env holds an ^AFLDB_SITE_DESIGN line (count only; value not printed)' <<< "$o" && ! grep -q '^PASS' <<< "$o" && ! grep -q 'classic\|footy' <<< "$o"; }
t "P1 POSITIVE: a .env with no AFLDB_SITE_DESIGN line -> PASS (count 0)" p1_env_ok envok
t "P1 POSITIVE: a commented-out '# AFLDB_SITE_DESIGN=...' line is not an ^AFLDB_SITE_DESIGN line -> PASS" p1_env_ok envcomment
t "P1 refuses a .env holding AFLDB_SITE_DESIGN=classic (exit 1, no PASS, the value is never printed)" p1_env_no envdesign
t "P1 refuses a .env holding a line that merely STARTS with AFLDB_SITE_DESIGN (the check is a prefix count)" p1_env_no envprefix
SDS=$W/sdshim; mkdir -p "$SDS"
cat > "$SDS/npx" << 'SHIM'
#!/usr/bin/env bash
[ "$*" = "--no-install tsx tools/build/resolve-site-design.ts --check" ] || { echo "SHIM-BADARGS: $*" >&2; exit 99; }
case ${SD_MODE:-} in
  classic) printf '%s\n' '{"design":"classic","source":"db"}';;
  footy) printf '%s\n' '{"design":"footy-record","source":"db"}';;
  envsrc) printf '%s\n' '{"design":"classic","source":"env"}';;
  spaced) printf '%s\n' '{"design": "classic", "source": "db"}';;
  refuse) echo "resolve-site-design: the stored site.frontend_design is not a known design (refused)" >&2; exit 1;;
  empty) :;;
  *) exit 98;;
esac
SHIM
chmod 755 "$SDS/npx"
p3_sd() { ( export PATH="$SDS:$PATH" SD_MODE=$1; eval "$P3A"; eval "$P3B"; eval "$P3C" ) 2>&1; }
p3_ok() { local o rc; o=$(p3_sd "$1"); rc=$?; echo "  [$1] rc=$rc: $o" | cut -c1-200; [ "$rc" = 0 ] && grep -qx 'PASS the build.s site design resolves to classic (source db): the Classic bundle will be baked' <<< "$o"; }
p3_no() { local o rc; o=$(p3_sd "$1"); rc=$?; echo "  [$1] rc=$rc: $(cut -c1-260 <<< "$o")"; [ "$rc" = 1 ] && grep -qF "STOP the build's site design does not resolve to classic from the database (exit $2, stdout '$3')" <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
t "P3 POSITIVE: the resolver (a PATH stub that also asserts its argv is exactly '--no-install tsx tools/build/resolve-site-design.ts --check') prints {\"design\":\"classic\",\"source\":\"db\"} -> PASS" p3_ok classic
t "P3 refuses a resolver printing footy-record (design not classic): exit 1, the STOP quotes the stdout, no PASS" p3_no footy 0 '{"design":"footy-record","source":"db"}'
t "P3 refuses classic with source env (the build would bake an env-chosen design)" p3_no envsrc 0 '{"design":"classic","source":"env"}'
t "P3 refuses a resolver that REFUSES (stderr text, exit 1, stdout empty): the check fails closed" p3_no refuse 1 ''
t "P3 refuses a resolver exiting 0 with NO output" p3_no empty 0 ''
t "P3 refuses the right design with different JSON spacing (the comparison is exact)" p3_no spaced 0 '{"design": "classic", "source": "db"}'
t "P3: r1_at_cand precedes the site-design input check"     before "$P3F" 'r1_at_cand "$CHK" "$CAND" || exit 1' 'resolve-site-design.ts --check'
t "P3: the site-design input check precedes the build session" before "$P3F" 'resolve-site-design.ts --check' 'tmux new-session'
p1_once() { [ "$(mainof "$P1S" | grep -c '^MH=\$(')" = 1 ] && [ "$(mainof "$P1S" | grep -c 'AFLDB_SITE_DESIGN. .env')" = 1 ]; }
t "P1: the .env site-design count and the migrationHead read each occur exactly once in main" p1_once

echo "-- E4. CAND-M P3b release_contract (the shipped function) on hand-made release.json files: siteDesign classic/db, migrationHead 119, migrationLedger ok (field names as in the lifecycle's release-a073cdd9612b.json; make-release.mjs writes none of these, so no sandbox release carries them)"
RCD=$W/rcfx; mkdir -p "$RCD"
rc_make() { # NAME JS-STATEMENT(S) applied to the object j after it is built from the CAND-M contract
  mkdir -p "$RCD/$1" && "$NODE" -e '
const j={schema:1,id:"3439bb3f3c5e-FIXTURE",revision:"3439bb3f3c5ebb369deb05b47315a0f8be7c8310",afldbEnv:"production",createdBy:"r1-rehearsal",migrationHead:"119_draftguru_gate_app_read.sql",
 migrationLedger:{status:"ok",rows:119,last:"119_draftguru_gate_app_read.sql",namesDigest:"e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf",baseRows:118,baseLast:"118_fixtures_unconfirmed_participants.sql",baseNamesDigest:"e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b",pending:["119_draftguru_gate_app_read.sql"],problems:[]},
 siteDesign:{design:"classic",source:"db"}};
eval(process.argv[2]); require("fs").writeFileSync(process.argv[1],JSON.stringify(j,null,2)+"\n")' "$RCD/$1/release.json" "$2"; }
rc_make ok ''; rc_make sd-footy 'j.siteDesign={design:"footy-record",source:"db"}'; rc_make sd-env 'j.siteDesign.source="env"'; rc_make sd-absent 'delete j.siteDesign'
rc_make head118 'j.migrationHead="118_fixtures_unconfirmed_participants.sql"'; rc_make head-absent 'delete j.migrationHead'
rc_make ml-legacy 'j.migrationLedger.status="legacy"'; rc_make ml-pending-empty 'j.migrationLedger.pending=[]'; rc_make ml-pending-two 'j.migrationLedger.pending.push("120_x.sql")'
rc_make ml-rows 'j.migrationLedger.rows=118'; rc_make ml-names 'j.migrationLedger.namesDigest="0".repeat(64)'; rc_make ml-base 'j.migrationLedger.baseRows=117'; rc_make ml-problems 'j.migrationLedger.problems=["x"]'; rc_make ml-absent 'delete j.migrationLedger'
rcc_ok() { local o rc; o=$(release_contract "$RCD/$1" 2>&1); rc=$?; echo "  [$1] rc=$rc: $(tail -n 1 <<< "$o" | cut -c1-200)"; [ "$rc" = 0 ] && grep -q '^PASS release.json: siteDesign classic (source db); migrationHead 119_draftguru_gate_app_read.sql; migrationLedger ok' <<< "$o"; }
rcc_no() { local o rc; o=$(release_contract "$RCD/$1" 2>&1); rc=$?; echo "  [$1] rc=$rc: $(tail -n 1 <<< "$o" | cut -c1-230)"; [ "$rc" = 1 ] && grep -qF 'STOP release.json does not carry the CAND-M build contract: ' <<< "$o" && grep -qF -- "$2" <<< "$o" && grep -qF 'do NOT promote' <<< "$o" && ! grep -q '^PASS' <<< "$o"; }
t "P3b release_contract POSITIVE: siteDesign classic/db, migrationHead 119, migrationLedger ok (119 rows, names digests, base 118, pending exactly [119]) -> PASS" rcc_ok ok
t "P3b refuses siteDesign footy-record" rcc_no sd-footy 'siteDesign {"design":"footy-record","source":"db"} is not classic/db'
t "P3b refuses siteDesign classic with source env" rcc_no sd-env 'is not classic/db'
t "P3b refuses a release.json with NO siteDesign (the build contract requires the key; only the rollback reads a missing key as classic)" rcc_no sd-absent 'siteDesign undefined is not classic/db'
t "P3b refuses migrationHead 118 (the candidate's head must be 119)" rcc_no head118 'migrationHead "118_fixtures_unconfirmed_participants.sql" is not 119_draftguru_gate_app_read.sql'
t "P3b refuses an ABSENT migrationHead" rcc_no head-absent 'migrationHead undefined is not 119_draftguru_gate_app_read.sql'
t "P3b refuses migrationLedger status legacy" rcc_no ml-legacy 'migrationLedger'
t "P3b refuses migrationLedger pending [] (pending must be exactly [119])" rcc_no ml-pending-empty 'pending exactly [119_draftguru_gate_app_read.sql]'
t "P3b refuses migrationLedger pending [119, 120_x.sql]" rcc_no ml-pending-two 'migrationLedger'
t "P3b refuses migrationLedger rows 118" rcc_no ml-rows 'migrationLedger'
t "P3b refuses a wrong migrationLedger namesDigest" rcc_no ml-names 'migrationLedger'
t "P3b refuses a wrong baseRows (117)" rcc_no ml-base 'migrationLedger'
t "P3b refuses a migrationLedger with problems" rcc_no ml-problems 'migrationLedger'
t "P3b refuses an ABSENT migrationLedger" rcc_no ml-absent 'migrationLedger undefined is not status ok'
t "P3b: release_contract is called after release_pins, both before anything promotes" before "$S/r1-p3b-build-check.sh" 'release_pins "$ROOT/releases/$NEW_ID" "$CAND" "$SUP_NEW"' 'release_contract "$ROOT/releases/$NEW_ID" || exit 1'

echo "-- F. promote (real release.mjs): links switch, the running service does NOT change"
RELM=$CHK/deploy/release.mjs
promote_refuse() { local pat=$1 out rc; shift
  out=$("$NODE" "$RELM" promote "$NEW" --attended --root "$ROOT" --pid "$(main_pid)" --skip-host-gate "d4 rehearsal sandbox" "$@" 2>&1); rc=$?
  printf '%s\n' "$out" | sed 's/^/    | /'; [ "$rc" = 1 ] && grep -q -- "$pat" <<< "$out"; }
t "promote with --not-after in the past is refused by the tool that moves the links (exit 1, 'promotion deadline passed')" promote_refuse 'promotion deadline passed' --not-after "$(( $(date +%s) - 60 ))"
t "links unchanged after the deadline refusal (current=$SERVE_ID previous=$PREV_ID)" links_are "$SERVE_ID" "$PREV_ID"
t "promote with --access-hold when no hold exists on this host is refused (exit 1, 'access hold ... does not exist')" promote_refuse 'access hold .* does not exist' --access-hold "$HOLD"
t "links unchanged after the access-hold refusal" links_are "$SERVE_ID" "$PREV_ID"
t "no promote line was written to events.log by the refusals" bash -c "! grep -q '\"op\":\"promote\"' '$ROOT/events.log' 2>/dev/null"
"$NODE" "$RELM" promote "$NEW" --attended --root "$ROOT" --pid "$(main_pid)" --skip-host-gate "d4 rehearsal sandbox"
t "links current=$NEW previous=$SERVE_ID" links_are "$NEW" "$SERVE_ID"
t "events.log gained exactly one promote line" bash -c "[ \"\$(grep -c '\"op\":\"promote\"' '$ROOT/events.log')\" = 1 ]"
t "before the restart the primary and workers still run the 7d92042f supervisor" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_OLD"
W1=$(for w in $(pgrep -P "$(main_pid)"); do tr '\0' '\n' < "/proc/$w/environ" | grep -qx AFLDB_WORKER_ID=1 && echo "$w"; done)
kill -9 "$W1"; for i in $(seq 1 40); do sleep 0.5; [ "$(pgrep -P "$(main_pid)" | wc -l)" = 2 ] && ! kill -0 "$W1" 2>/dev/null && break; done
echo "killed worker 1 (pid $W1); workers now: $(pgrep -P "$(main_pid)" | tr '\n' ' ')"
t "a crash re-fork (worker 1 killed) stays in the 7d92042f release, ordinals 1 and 2" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_OLD"

echo "-- G. restart = the CAND supervisor from the CAND release"
systemctl --user restart "$UNIT" && up
echo "serving line: $(serving_line)"
t "P5 identity: primary in releases/$NEW, supervisor 4e8ea9b5, workers 1 and 2, names 1/1" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$NEW")" "$SUP_NEW"
t "supervisor log names the CAND release and revision" bash -c "[[ '$(serving_line)' == *\"serving build $NEWB release $NEW revision $CAND\"* ]]"
t "the checkout is at CAND (P2 moved it) and its supervisor is the one blob 4e8ea9b5" bash -c "[ \"\$(git -C '$CHK' rev-parse HEAD)\" = $CAND ] && [ \"\$(sha256sum < '$CHK/deploy/server-cluster.mjs' | cut -c1-64)\" = $SUP_NEW ]"
RV=$(cd "$CHK" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1); RC=$?; echo "$RV" | tail -n 2
t "P5 check 4: 2/2, ordinals 1 and 2" revalidate_ordinals "$RV" "$RC" 2026
t "raw-head check: titles, robots, winner, 14 badges, genuine 404s, sitemap codes, /brownlow/1897 now 404" rawhead_run "$CHK/.env" "$PORT" check "$W/bl.json" 1897 "$W/sunday.json"
t "P6 tick on the new build" p6ok
mkdir "$W/sit"   # the sitting's evidence directory (RUNBOOK: SIT); each S9 run and the browser get a NEW subdirectory
s9_run() { local d=$W/sit/$1 o rc i; o=$( ( cd "$W" && bash "$S/r1-s9-public-smoke.sh" "http://127.0.0.1:$PORT" "$d" "$2" "$3" ) 2>&1 ); rc=$?; printf '%s\n' "$o" | sed 's/^/    | /'
  for i in $(seq 1 20); do grep -q '^S9 RESULT ' "$d/s9.txt" 2> /dev/null && break; sleep 0.2; done
  [ "$rc" = 0 ] && grep -q '^S9 RESULT PASS' <<< "$o" && grep -q '^S9 RESULT PASS' "$d/s9.txt" && grep -q "^S9 CONFIG origin=http://127.0.0.1:$PORT mode=rehearsal evidence=$d " <<< "$o"; }
s9_again() { local d=$W/sit/$1 h0 o rc; h0=$(cd "$d" && sha256sum s9.txt); o=$( ( cd "$W" && bash "$S/r1-s9-public-smoke.sh" "http://127.0.0.1:$PORT" "$d" "$2" "$3" ) 2>&1 ); rc=$?; echo "  -> rc=$rc: $(tail -n 1 <<< "$o")"
  [ "$rc" = 2 ] && grep -q 'already exists' <<< "$o" && [ "$(cd "$d" && sha256sum s9.txt)" = "$h0" ] && [ "$(ls -A "$d")" = s9.txt ]; }
t "S9 (loopback origin as the explicit argument, new evidence dir sit/s9-promote): serving $NEWB, $SERVE_B 404; s9.txt written there" s9_run s9-promote "$NEWB" "$SERVE_B"
t "S9 again into sit/s9-promote: refused (exit 2), the first transcript byte-identical and alone" s9_again s9-promote "$NEWB" "$SERVE_B"
COOKIE=$( ( set -a; . "$CHK/.env"; set +a; "$NODE" -e 'const c=require("node:crypto");const p=Buffer.from(JSON.stringify({v:1,kind:"beta",sub:"d4-reh",exp:Math.floor(Date.now()/1000)+900,epoch:1}));process.stdout.write("afldb_beta="+p.toString("base64url")+"."+c.createHmac("sha256",process.env.AFLDB_SESSION_SECRET).update(p).digest().toString("base64url"))' ) )
if [ -d "$NM/@playwright/test" ]; then
  t "browser runner (loopback origin as the explicit argument, new output dir sit/browser, headless, desktop + mobile): VERDICT PASS" env R1_BROWSER_COOKIE="$COOKIE" R1_HEADLESS=1 \
    R1_PLAYWRIGHT="$NM/@playwright/test" "$NODE" "$S/r1-browser.cjs" "http://127.0.0.1:$PORT" "$W/sit/browser" 1897
  ls "$W/sit/browser" 2>/dev/null | tr '\n' ' '; echo
  BRH=$(cd "$W/sit/browser" 2> /dev/null && sha256sum ./* | sha256sum)
  br_again() { local o rc; o=$( ( cd "$W" && env R1_BROWSER_COOKIE="$COOKIE" R1_HEADLESS=1 R1_PLAYWRIGHT="$NM/@playwright/test" "$NODE" "$S/r1-browser.cjs" "http://127.0.0.1:$PORT" "$W/sit/browser" 1897 ) 2>&1 ); rc=$?; echo "  -> rc=$rc: $o"
    [ "$rc" = 2 ] && grep -q 'EEXIST' <<< "$o" && [ "$(cd "$W/sit/browser" && sha256sum ./* | sha256sum)" = "$BRH" ]; }
  t "browser again into sit/browser: refused (exit 2, EEXIST) before the browser starts; the earlier screenshots and result.json byte-identical" br_again
else sk "browser runner (headless seam): $NM/@playwright/test is absent, so the runner cannot load Playwright (VISUAL: UNVERIFIED for this rehearsal; not a failure)"; fi

echo "-- H. rollback through r1_bind_tools' verified copy of CAND while the checkout has DRIFTED, then restart = the 7d92042f supervisor again"
# D4 amended (b): the rollback target is the expected retained release (SERVE_ID, 7d92042f). The checkout drifts first: HEAD back to OLD,
# its working-tree release.mjs replaced by a stub that would print DRIFTED-TOOL-RAN, an untracked file. r1_bind_tools (shipped bytes,
# sourced) binds CAND from the object database; the rollback and the season refresh then run only from that copy, as r1-rollback.sh does.
git -C "$CHK" reset -q --soft "$OLD"; printf 'console.log("DRIFTED-TOOL-RAN"); process.exit(97);\n' > "$CHK/deploy/release.mjs"; : > "$CHK/untracked-drift"
drift_on() { [ "$("$NODE" "$CHK/deploy/release.mjs" 2>&1)" = DRIFTED-TOOL-RAN ] && head_is "$CHK" "$OLD" && [ -n "$(git -C "$CHK" status --porcelain)" ]; }
t "drift fixture: the checkout is at OLD, dirty, and its own release.mjs is the stub" drift_on
mkdir -p "$W/tt"; TB=; BT=$(export TMPDIR=$W/tt; r1_bind_tools "$CHK" && echo "TB=$R1_TB"); echo "$BT" | sed 's/^/    | /'; TB=$(sed -n 's/^TB=//p' <<< "$BT")
bound() { [ -n "$TB" ] && [ -d "$TB" ] && cmp -s "$TB/deploy/release.mjs" "$CREL" && [ "$(git hash-object --no-filters "$TB/deploy/release.mjs")" = "$CAND_RELEASE_BLOB" ]; }
t "r1_bind_tools on the drifted checkout: TOOLS BOUND, and the bound release.mjs is CAND's blob $CAND_RELEASE_BLOB" bound
RBN=$("$NODE" "$TB/deploy/release.mjs" rollback --attended --to "$SERVE_ID" --ledger-head 119_draftguru_gate_app_read.sql --root "$ROOT" --skip-host-gate "d4 rehearsal sandbox" 2>&1); RBNC=$?
printf '%s\n' "$RBN" | tail -n 3 | sed 's/^/    no-accept| /'
rb_needs_accept() { [ "$RBNC" != 0 ] && grep -qF 'the database is 1 migration(s) ahead of the target (119_draftguru_gate_app_read.sql applied, target built at 118_fixtures_unconfirmed_participants.sql)' <<< "$RBN" \
  && grep -qF 'repeat with --accept-schema-ahead 119_draftguru_gate_app_read.sql' <<< "$RBN" && links_are "$NEW" "$SERVE_ID"; }
t "CAND5: rollback at ledger 119 WITHOUT --accept-schema-ahead is refused (the 7d92042f fixture release records head 118), links unchanged" rb_needs_accept
RBO=$("$NODE" "$TB/deploy/release.mjs" verify "$SERVE_ID" --root "$ROOT" 2>&1 && "$NODE" "$TB/deploy/release.mjs" rollback --attended --to "$SERVE_ID" --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql --root "$ROOT" --skip-host-gate "d4 rehearsal sandbox" 2>&1); RBC=$?
printf '%s\n' "$RBO" | tail -n 6 | sed 's/^/    | /'
rb_ok() { [ "$RBC" = 0 ] && ! grep -q DRIFTED-TOOL-RAN <<< "$RBO" && grep -qF 'accepted with --accept-schema-ahead 119_draftguru_gate_app_read.sql' <<< "$RBO"; }
t "verify $SERVE_ID and rollback --to $SERVE_ID --ledger-head 119 --accept-schema-ahead 119 (as r1-rollback.sh) through the BOUND tool succeed (exit 0, ledger accepted); the drifted stub never ran" rb_ok
t "links current=$SERVE_ID previous=$NEW" links_are "$SERVE_ID" "$NEW"
t "rollback verify's BUILD_ID rule: previous/.next/standalone/.next/BUILD_ID is the CAND build $NEWB" bash -c "[ \"\$(cat '$ROOT/previous/.next/standalone/.next/BUILD_ID')\" = '$NEWB' ]"
t "before the restart the CAND supervisor still serves" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$NEW")" "$SUP_NEW"
systemctl --user restart "$UNIT" && up
echo "serving line: $(serving_line)"
t "rollback verify 3: primary in the 7d92042f release, supervisor d82f24c4, workers 1 and 2" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_OLD"
t "supervisor log names the 7d92042f release again" bash -c "[[ '$(serving_line)' == *\"serving build $SERVE_B release $SERVE_ID revision $SERVE\"* ]]"
RV=$(cd "$TB" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1); RC=$?; echo "$RV" | tail -n 2
t "rollback verify 4: the BOUND CAND CLI (cd \$TB, .env and node_modules linked from the drifted checkout) against the rolled-back cluster 2/2" revalidate_ordinals "$RV" "$RC" 2026
nodrift_rv() { ! grep -q DRIFTED-TOOL-RAN <<< "$RV"; }
t "  ... and the drifted stub never ran" nodrift_rv
rm -rf -- "$TB"; git -C "$CHK" reset -q --hard "$CAND"; rm -f "$CHK/untracked-drift"
echo "  after drift removal: HEAD $(git -C "$CHK" rev-parse HEAD) branch $(git -C "$CHK" rev-parse --abbrev-ref HEAD); status: [$(git -C "$CHK" status --porcelain --ignored=no 2>&1 | tr '\n' ' ')]"
t "drift removed: the checkout is a clean CAND again" clean_and_at "$CAND"
t "raw-head check after rollback (no ISSUE-367 controls)" rawhead_run "$CHK/.env" "$PORT" check "$W/bl.json" none "$W/sunday.json"
tn "raw-head check after rollback WITH the 1897 control (the old build serves it: the control has teeth)" rawhead_run "$CHK/.env" "$PORT" check "$W/bl.json" 1897 ""
t "S9 after rollback into a NEW evidence dir sit/s9-rollback: serving $SERVE_B, $NEWB 404" s9_run s9-rollback "$SERVE_B" "$NEWB"
t "the promote-time S9 transcript is still there, unchanged by the rollback run" bash -c "grep -q '^S9 RESULT PASS' '$W/sit/s9-promote/s9.txt' && [ \"\$(ls -A '$W/sit/s9-promote')\" = s9.txt ]"

echo "-- H2. CAND-M rollback links (review F-004, D-R5): the SHIPPED links block cut out of r1-rollback.sh and run on sandbox roots through CAND's own release.mjs (bound by r1_bind_tools); the restart instruction is printed BEFORE the ledger verdict"
RBS=$S/r1-rollback.sh
RBLK=$(sed -n '/^    FROM=\$(readlink "\$ROOT\/current"); echo "current before: \$FROM"$/,/^    exit \$LRC;;$/p' "$RBS" | sed '$ s/;;$//')
rbblk_ok() { [ "$(printf '%s\n' "$RBLK" | wc -l)" -gt 20 ] && grep -qF 'ROLLBACK RESULT LINKS SWITCHED' <<< "$RBLK" && grep -qF 'ROLLBACK LEDGER CHECK FAIL' <<< "$RBLK" && grep -qF 'D-R5: no GAP-029 production stage may run' <<< "$RBLK" && [ "$(tail -n 1 <<< "$RBLK")" = '    exit $LRC' ] && ! grep -q '^  verify)' <<< "$RBLK"; }
t "rollback links: the block was cut out of the shipped script (from the FROM= line to 'exit \$LRC'; more than 20 lines; it holds the LINKS SWITCHED, LEDGER CHECK FAIL and D-R5 lines and stops before the verify mode)" rbblk_ok
RBN=$W/rbnode.sh
cat > "$RBN" << 'SHIM'
#!/usr/bin/env bash
# d4 rehearsal node shim for H2 (a sandbox helper, not a shipped file): runs the REAL node on CAND's bound release.mjs with the sandbox root added
# (and --skip-host-gate for the rollback); RB_MODE=nohead removes --ledger-head and --accept-schema-ahead; RB_MODE=dropline removes the ledger line from the output
set -u
sub=${2:-}
if [ "$sub" = verify ]; then exec "$RB_NODE" "$@" --root "$RB_ROOT"; fi
if [ "$sub" = rollback ]; then
  new=(); skip=0
  for a in "$@"; do
    if [ "$skip" = 1 ]; then skip=0; continue; fi
    if [ "${RB_MODE:-}" = nohead ] && { [ "$a" = --ledger-head ] || [ "$a" = --accept-schema-ahead ]; }; then skip=1; continue; fi
    new+=("$a")
  done
  out=$("$RB_NODE" "${new[@]}" --root "$RB_ROOT" --skip-host-gate "d4 rehearsal sandbox" 2>&1); rc=$?
  if [ "${RB_MODE:-}" = dropline ]; then out=$(grep -v '^release: ledger: ' <<< "$out" || true); fi
  printf '%s\n' "$out"; exit $rc
fi
exec "$RB_NODE" "$@"
SHIM
chmod 755 "$RBN"
rb_root() { # NAME TARGET-HEAD|none: a sandbox root, current -> the CAND release, previous -> a copy of the 7d92042f release whose release.json carries migrationHead TARGET-HEAD (or none)
  local r=$W/rb-$1; rm -rf "$r"; mkdir -p "$r/releases" && cp -a "$ROOT/releases/$NEW" "$ROOT/releases/$SERVE_ID" "$r/releases/" && ln -s "releases/$NEW" "$r/current" && ln -s "releases/$SERVE_ID" "$r/previous" || return 1
  "$NODE" -e 'const fs=require("fs");const f=process.argv[1]+"/release.json",j=JSON.parse(fs.readFileSync(f,"utf8"));if(process.argv[2]==="none")delete j.migrationHead;else j.migrationHead=process.argv[2];fs.writeFileSync(f,JSON.stringify(j,null,2)+"\n")' "$r/releases/$SERVE_ID" "$2"; }
rb_links() { # NAME MODE: the extracted block, with the script's own variables set to the sandbox
  local r=$W/rb-$1
  ( set -euo pipefail; export LC_ALL=C RB_NODE=$NODE RB_ROOT=$r RB_MODE=${2:-none} TMPDIR=$W/tt
    N=$RBN; CHK=$CHK; ROOT=$r; OLD=$SERVE_ID; LEDGER=119_draftguru_gate_app_read.sql
    cd "$CHK"; eval "$RBLK" ) 2>&1; }
rbcase() { # NAME TARGET-HEAD MODE EXPECTED-RC PASS|FAIL [WHY-TEXT]
  rb_root "$1" "$2" || return 1
  local o rc a b d; o=$(rb_links "$1" "$3"); rc=$?; printf '%s\n' "$o" | tail -n 6 | cut -c1-240 | sed 's/^/    | /'
  [ "$rc" = "$4" ] || { echo "  rc $rc, expected $4"; return 1; }
  a=$(grep -n '^ROLLBACK RESULT LINKS SWITCHED ' <<< "$o" | head -n 1 | cut -d: -f1); d=$(grep -n '^D-R5: no GAP-029 production stage may run while the serving release' <<< "$o" | head -n 1 | cut -d: -f1)
  if [ "$5" = PASS ]; then b=$(grep -n '^ROLLBACK LEDGER PASS: ' <<< "$o" | head -n 1 | cut -d: -f1); ! grep -q '^ROLLBACK LEDGER CHECK FAIL' <<< "$o" || return 1
  else b=$(grep -n '^ROLLBACK LEDGER CHECK FAIL: ' <<< "$o" | head -n 1 | cut -d: -f1); ! grep -q '^ROLLBACK LEDGER PASS' <<< "$o" && grep -qF -- "$6" <<< "$o" || return 1; fi
  [[ $a =~ ^[0-9]+$ && $b =~ ^[0-9]+$ && $d =~ ^[0-9]+$ ]] && [ "$a" -lt "$b" ] && [ "$b" -lt "$d" ] || { echo "  order: LINKS SWITCHED at $a, ledger verdict at $b, D-R5 at $d"; return 1; }
  grep -q '^PASS current -> ' <<< "$o" && [ "$(readlink "$W/rb-$1/current") $(readlink "$W/rb-$1/previous")" = "releases/$SERVE_ID releases/$NEW" ]
}
H118=118_fixtures_unconfirmed_participants.sql
t "rollback links POSITIVE: the target built at 118, ledger 119, --accept-schema-ahead 119: exit 0, LINKS SWITCHED then 'ROLLBACK LEDGER PASS' then the D-R5 line; links switched to $SERVE_ID" rbcase pass "$H118" none 0 PASS
t "rollback links, TARGET-UNKNOWN (the target's release.json has no migrationHead): exit 3, the restart instruction (LINKS SWITCHED) BEFORE 'ROLLBACK LEDGER CHECK FAIL: target-unknown', then the D-R5 line; links switched" \
  rbcase target-unknown none none 3 FAIL 'ROLLBACK LEDGER CHECK FAIL: target-unknown (the target release records no migration head)'
t "rollback links, NOT-CHECKED (--ledger-head not seen by release.mjs: the shim removes it): exit 3, LINKS SWITCHED BEFORE 'ROLLBACK LEDGER CHECK FAIL: not-checked', then D-R5" \
  rbcase not-checked "$H118" nohead 3 FAIL 'ROLLBACK LEDGER CHECK FAIL: not-checked (--ledger-head was not seen by release.mjs)'
t "rollback links, NO LEDGER LINE (the shim drops the 'release: ledger:' line): exit 3, LINKS SWITCHED BEFORE 'ROLLBACK LEDGER CHECK FAIL: no ledger line printed', then D-R5" \
  rbcase no-line "$H118" dropline 3 FAIL 'ROLLBACK LEDGER CHECK FAIL: no ledger line printed'
t "rollback links, an UNEXPECTED ledger line (the target's head equals the ledger head, so release.mjs prints 'equals the ledger head'): exit 3, LINKS SWITCHED BEFORE 'ROLLBACK LEDGER CHECK FAIL: an unexpected ledger line', then D-R5" \
  rbcase unexpected 119_draftguru_gate_app_read.sql none 3 FAIL 'ROLLBACK LEDGER CHECK FAIL: an unexpected ledger line'
rb_refused() { # release.mjs itself refuses (the target expects a migration the ledger lacks): no link moves, exit 1, no LINKS SWITCHED, no ledger verdict
  rb_root refused 120_fixture_ahead.sql || return 1
  local o rc; o=$(rb_links refused none); rc=$?; printf '%s\n' "$o" | tail -n 4 | cut -c1-240 | sed 's/^/    | /'
  [ "$rc" = 1 ] && grep -qF 'STOP release.mjs rollback exited 1' <<< "$o" && ! grep -q '^ROLLBACK RESULT LINKS SWITCHED' <<< "$o" && ! grep -q '^ROLLBACK LEDGER' <<< "$o" \
    && [ "$(readlink "$W/rb-refused/current") $(readlink "$W/rb-refused/previous")" = "releases/$NEW releases/$SERVE_ID" ]; }
t "rollback links, release.mjs REFUSES (the target expects 120_fixture_ahead.sql, the ledger is at 119): exit 1, 'STOP release.mjs rollback exited 1', no LINKS SWITCHED line, no ledger verdict, links unchanged" rb_refused
t "rollback links: every run removed its bound-tools directory (nothing left in \$TMPDIR)" bash -c "[ -z \"\$(ls -A '$W/tt')\" ]"
rm -rf "$W"/rb-pass "$W"/rb-target-unknown "$W"/rb-not-checked "$W"/rb-no-line "$W"/rb-unexpected "$W"/rb-refused

echo "-- I. without the drop-in the checkout's supervisor would serve: P1 refuses that state"
rm "$UD/$UNIT.service.d/release-route.conf"; systemctl --user daemon-reload
tn "P1 route check with no release-route.conf" service_route "$UNIT" "$ROOT" "$NODE"
systemctl --user restart "$UNIT" && up; echo "primary cwd without the drop-in: $(readlink "/proc/$(main_pid)/cwd")"
tn "P1 identity when systemd runs the checkout" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_OLD"
printf '%s\n' '[Service]' "WorkingDirectory=$ROOT/current" > "$UD/$UNIT.service.d/release-route.conf"; systemctl --user daemon-reload; systemctl --user restart "$UNIT" && up
t "drop-in restored: the release supervisor serves again" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_OLD"

echo "-- J. rule fixtures (no service)"
tn "revalidate: 1/2 reached"      revalidate_ordinals "REVALIDATED season 2026: 1/2 worker(s) reached (1) in 4 request(s)." 0 2026
tn "revalidate: ordinals 1,3"     revalidate_ordinals "REVALIDATED season 2026: 2/2 worker(s) reached (1,3) in 2 request(s)." 0 2026
tn "revalidate: INCOMPLETE line"  revalidate_ordinals $'INCOMPLETE season 2026: 1/2\nREVALIDATED season 2026: 2/2 worker(s) reached (1,2) in 2 request(s).' 0 2026
tn "revalidate: exit 1"           revalidate_ordinals "REVALIDATED season 2026: 2/2 worker(s) reached (2,1) in 2 request(s)." 1 2026
t  "revalidate: 2/2 (2,1)"        revalidate_ordinals "REVALIDATED season 2026: 2/2 worker(s) reached (2,1) in 3 request(s)." 0 2026

echo "-- P4. the promotion window: p4_cutoff, p4_before_cutoff, the fixture mutation, and the enforcement lines of CAND's release.mjs"
P4=$S/r1-p4-gate-promote.sh
p4c() { ( R1_LIB_ONLY=1; . "$1"; shift; p4_cutoff "$@" ) 2>&1; }
p4_pending_literals() { [ "$(grep -c "^CUTOFF_LOCAL='$CU'" "$P4")" = 1 ] && [ "$(grep -c "^RESTART_BY_LOCAL='$RB'" "$P4")" = 1 ] \
  && [ "$(grep -c '^CUTOFF_LOCAL=' "$P4")" = 1 ] && [ "$(grep -c '^RESTART_BY_LOCAL=' "$P4")" = 1 ] \
  && ( R1_LIB_ONLY=1; . "$P4"; [ "$CUTOFF_LOCAL" = "$CU" ] && [ "$RESTART_BY_LOCAL" = "$RB" ] ); }   # DATED PACKET: $CU/$RB are the shipped literals (PENDING, or '<SL> HH:MM' / '<SL> HH:MM' read from the shipped bytes)
p4_stops() { local out rc; out=$(p4c "$P4" "$1" "${2:-}"); rc=$?; echo "  p4_cutoff '$1'${2:+ ($2)} -> rc=$rc: $out"
  [ "$rc" = 1 ] && [[ $out == STOP* ]] && { [ -z "${3:-}" ] || grep -q -- "$3" <<< "$out"; }; }
t "the shipped P4 has CUTOFF_LOCAL '$CU' and RESTART_BY_LOCAL '$RB' (one line each; read back by sourcing)" p4_pending_literals
t "p4_cutoff PENDING -> rc 1 and the PENDING STOP line" p4_stops PENDING "" '^STOP promotion cutoff PENDING: no sitting date or window is approved'
t "p4_cutoff PENDING with the restart label -> rc 1, 'STOP restart deadline PENDING'" p4_stops PENDING 'restart deadline' '^STOP restart deadline PENDING'
for bad in '' 'tomorrow' '2026-12-08' '2026-12-08 11:30:00' '2026-02-30 11:30' '2026-10-04 02:30'; do
  t "p4_cutoff '$bad' -> rc 1, STOP" p4_stops "$bad"
done
FIXD=2026-12-08; [ "$SL" != "$FIXD" ] || FIXD=2026-12-10   # DATED PACKET: the FIXTURE day must never be the shipped sitting date (both are AEDT days: 11:30 = 00:30Z)
FIXV="$FIXD 11:30"   # FIXTURE value, not an approved window
CEXP=$(TZ=Australia/Melbourne date -d "$FIXV" +%s); CUTC=$(date -u -d "${FIXD}T00:30:00Z" +%s)
p4_fixture_ok() { local out rc; out=$(p4c "$P4" "$FIXV" ""); rc=$?; echo "  p4_cutoff 'FIXTURE value' '$FIXV' -> rc=$rc $out (date -d: $CEXP; 00:30Z: $CUTC)"
  [ "$rc" = 0 ] && [[ $out =~ ^[0-9]{10}$ ]] && [ "$out" = "$CEXP" ] && [ "$out" = "$CUTC" ]; }
t "p4_cutoff 'FIXTURE value' '$FIXV' -> rc 0, ten digits, equal to TZ=Australia/Melbourne date -d and to 00:30Z (AEDT = UTC+11)" p4_fixture_ok
p4bc() { ( R1_LIB_ONLY=1; . "$P4"; p4_before_cutoff "$@" ); }
p4bc_malformed() { p4bc abc 1234567890123; [ $? = 2 ] || return 1; p4bc "$CEXP" 123; [ $? = 2 ]; }
t "p4_before_cutoff at exactly CUTOFF*1000 -> 0 (hh:mm:00.000 is permitted)"        p4bc "$CEXP" "${CEXP}000"
t "p4_before_cutoff 1 ms before the cutoff -> 0"                                     p4bc "$CEXP" "$(( CEXP * 1000 - 1 ))"
tn "p4_before_cutoff 1 ms after the cutoff -> non-zero (refused from 1 ms later)"    p4bc "$CEXP" "$(( CEXP * 1000 + 1 ))"
t "p4_before_cutoff rejects a malformed epoch or ms value with exit 2"               p4bc_malformed
if [ $DATED = 1 ]; then   # DATED PACKET: the SHIPPED literals through p4_cutoff / p4_before_cutoff, the clock being the fake clock at the sitting date
  CUE=$(TZ=Australia/Melbourne date -d "$CU" +%s); RBE=$(TZ=Australia/Melbourne date -d "$RB" +%s)
  CUI=$(date -u -d "$CU $(TZ=Australia/Melbourne date -d "$SL 12:00" +%z)" +%s)   # an independent route: the zone's numeric offset on that day
  p4_shipped() { local c r; c=$(p4c "$P4" "$CU" ""); r=$(p4c "$P4" "$RB" "restart deadline"); echo "  p4_cutoff '$CU' -> $c; '$RB' -> $r (date -d: $CUE, $RBE; offset route: $CUI)"
    [[ $c =~ ^[0-9]{10}$ && $r =~ ^[0-9]{10}$ ]] && [ "$c" = "$CUE" ] && [ "$c" = "$CUI" ] && [ "$r" = "$RBE" ] && [ $(( r - c )) = 300 ] && [ $(( r - c )) -le 1800 ]; }
  t "DATED: p4_cutoff of the shipped literals '$CU' and '$RB' read as ten-digit epochs equal to GNU date -d and to the zone-offset route, and RB - CU = 300 s (5 minutes; the 30-minute rule allows 1800 s)" p4_shipped
  p4_clk() { local ms=$1 want=$2 o; o=$(atclock "$ms" bash -c 'R1_LIB_ONLY=1; . "$1"; N=$(date +%s%3N); if p4_before_cutoff "$2" "$N"; then echo "$N PERMITTED"; else echo "$N REFUSED"; fi' _ "$P4" "$CUE" 2>&1); echo "  [clock $ms] -> $o"; [ "$o" = "$ms $want" ]; }
  mel() { TZ=Australia/Melbourne date -d "@$1" '+%F %T'; }   # EPOCH -> Melbourne wall time (labels only; the instants come from CUE, D-001)
  t "DATED: fake clock $(mel $(( CUE - 1 ))).999 (1 ms before the cutoff) -> the cutoff check PERMITS" p4_clk "$(( CUE * 1000 - 1 ))" PERMITTED
  t "DATED: fake clock $(mel "$CUE").000 (exactly the cutoff) -> PERMITS"                p4_clk "$(( CUE * 1000 ))" PERMITTED
  t "DATED: fake clock $(mel "$CUE").001 (1 ms past the cutoff) -> REFUSES"              p4_clk "$(( CUE * 1000 + 1 ))" REFUSED
  t "DATED: fake clock $(mel $(( CUE + 60 ))).000 (60 s past the cutoff) -> REFUSES"     p4_clk "$(( (CUE + 60) * 1000 ))" REFUSED
fi
# The FIXTURE mutation: a copy of P4 in the private workspace whose two literals hold a FIXTURE value, every changed line labelled.
MUT=$W/mutated; MCTL=$W/control; mkdir -p "$MUT" "$MCTL"; cp -a "$S"/. "$MUT"/; cp -a "$S"/. "$MCTL"/
sed -e "s|^CUTOFF_LOCAL='[^']*'.*\$|CUTOFF_LOCAL='$FIXD 11:30'   # FIXTURE-NOT-APPROVED|" \
    -e "s|^RESTART_BY_LOCAL='[^']*'.*\$|RESTART_BY_LOCAL='$FIXD 11:35'   # FIXTURE-NOT-APPROVED|" \
    -e "2i # FIXTURE-NOT-APPROVED: a fixture-dated copy of r1-p4-gate-promote.sh made by the D4 rehearsal; no sitting date or window is approved; never ship it" \
    "$P4" > "$MUT/r1-p4-gate-promote.sh.new" && mv "$MUT/r1-p4-gate-promote.sh.new" "$MUT/r1-p4-gate-promote.sh"
MP4=$MUT/r1-p4-gate-promote.sh
echo "  mutated lines (diff of the shipped P4 against the fixture copy):"; diff "$P4" "$MP4" | grep '^[<>]' | cut -c1-170 | sed 's/^/    /'
mut_diff() { [ "$(diff "$P4" "$MP4" | grep -c '^>')" = 3 ] && [ "$(diff "$P4" "$MP4" | grep -c '^<')" = 2 ] && [ "$(diff "$P4" "$MP4" | grep '^>' | grep -c 'FIXTURE-NOT-APPROVED')" = 3 ]; }
t "the fixture copy differs from P4 by exactly the three FIXTURE-NOT-APPROVED lines (2 changed + 1 banner)" mut_diff
WANT=$(awk '$2=="r1-p4-gate-promote.sh" || $2=="*r1-p4-gate-promote.sh" {print $1}' "$S/SHA256SUMS"); GOT=$(sha256sum < "$MP4" | cut -c1-64)
echo "  manifest entry r1-p4-gate-promote.sh ${WANT:-MISSING}; fixture copy $GOT"
mut_hash_differs() { [ -n "$WANT" ] && [ "$WANT" != "$GOT" ] && [ "$WANT" = "$(sha256sum < "$P4" | cut -c1-64)" ]; }
t "the fixture copy's sha256 differs from the manifest entry for r1-p4-gate-promote.sh (the entry exists and equals the shipped P4)" mut_hash_differs
t "control: the manifest against a directory holding the UNMUTATED copy passes sha256sum -c --strict" bash -c "cd '$MCTL' && sha256sum -c --strict SHA256SUMS > /dev/null"
MOUT=$(cd "$MUT" && sha256sum -c --strict SHA256SUMS 2>&1); MRC=$?; printf '%s\n' "$MOUT" | grep -v ': OK$' | sed 's/^/    /'
mut_manifest_fails() { [ "$MRC" != 0 ] && grep -qx 'r1-p4-gate-promote.sh: FAILED' <<< "$MOUT" && [ "$(grep -c ': OK$' <<< "$MOUT")" = 15 ]; }
t "the manifest against a directory holding the fixture copy FAILS (rc non-zero; r1-p4-gate-promote.sh: FAILED; the other fifteen members OK): a fixture-dated packet cannot pass the printed section 0 pin" mut_manifest_fails
t "the manifest file itself is unchanged in that directory (the printed digest alone would NOT catch the mutation; the -c step does)" bash -c "[ \"\$(sha256sum < '$MUT/SHA256SUMS' | cut -c1-64)\" = \"\$(sha256sum < '$S/SHA256SUMS' | cut -c1-64)\" ]"
mut_literals() { local a b; a=$( ( R1_LIB_ONLY=1; . "$MP4"; p4_cutoff "$CUTOFF_LOCAL" ) 2>&1 ); b=$( ( R1_LIB_ONLY=1; . "$MP4"; p4_cutoff "$RESTART_BY_LOCAL" 'restart deadline' ) 2>&1 )
  echo "  fixture copy: cutoff $a restart-by $b"; [ "$a" = "$CEXP" ] && [[ $b =~ ^[0-9]{10}$ ]] && [ "$b" -gt "$a" ]; }
t "fixture copy: both literals read as real Australia/Melbourne times and RESTART_BY is after the cutoff (the copy is a faithful dated P4)" mut_literals
t "fixture copy still refuses off afldb-prod (guard exit 2, the exact line), so it cannot act on any host" guard "$MP4" "$NEW" "$HOLD"
# The host-gate fixture. release.mjs at 18a018d6: cmdHostGate :1767; evaluateHostGate :280-309 reads state.aptActive (:286, any entry refuses),
# state.aptProcesses (:287, any entry refuses), state.nextAptUpgradeMs (:288-294, refuses when due within 90 min), state.rebootRequired
# (:295, warning only), state.needrestartHold (:299-305, missing is a warning unless --strict), state.units (:306, facts only);
# collectHostState :1249-1253 takes the fixture as the whole state, nowMs defaulting to Date.now(). So: no apt activity, the next
# apt-daily-upgrade six hours away, no pending reboot, needrestart holding afldb and postgresql, no unit snapshots -> nothing to refuse.
"$NODE" -e 'const n=Date.now();process.stdout.write(JSON.stringify({aptActive:[],aptProcesses:[],nextAptUpgradeMs:n+6*3600*1000,rebootRequired:{present:false,pkgs:[]},needrestartHold:{afldb:true,postgresql:true},units:{}}))' > "$W/hoststate.json"
NA=$(( $(date +%s) + 3600 )); NAP=$(( $(date +%s) - 60 ))
hg() { "$NODE" "$1" host-gate --mode promote "${@:2}" --host-state "$W/hoststate.json" 2>&1; }
echo "  host-gate fixture: $(cat "$W/hoststate.json")"
OUTC=$(hg "$CHK/deploy/release.mjs" --not-after "$NA"); RCC=$?; printf '%s\n' "$OUTC" | sed 's/^/    ctl| /'
hg_control() { [ "$RCC" = 0 ] && grep -qx 'release: HOST GATE PASS' <<< "$OUTC" && [ "$(grep -c 'PROMOTION DEADLINE ENFORCED' <<< "$OUTC")" = 1 ] \
  && [ "$(grep -c 'ACCESS HOLD ENFORCED' <<< "$OUTC")" = 0 ] && [ "$(grep -c 'REFUSE' <<< "$OUTC")" = 0 ]; }
t "control (fixture, future --not-after, no hold): the host gate itself PASSES: exit 0, HOST GATE PASS, exactly one PROMOTION DEADLINE ENFORCED line, no ACCESS HOLD line, no REFUSE line" hg_control
if [ ! -e /run/afldb-access/hold ] && [ "$(id -u)" != 0 ]; then
  OUTH=$(hg "$CHK/deploy/release.mjs" --not-after "$NA" --access-hold "$HOLD"); RCH=$?; printf '%s\n' "$OUTH" | sed 's/^/    hold| /'
  hg_hold_rc() { [ "$RCH" = 1 ]; }
  hg_hold_refuse() { [ "$(grep -Ec "^release: REFUSE access hold $HOLD \(host-gate\): no access hold record: .* does not exist" <<< "$OUTH")" = 1 ]; }
  hg_hold_none() { [ "$(grep -c 'ACCESS HOLD ENFORCED' <<< "$OUTH")" = 0 ] && grep -qx 'release: HOST GATE REFUSED' <<< "$OUTH"; }
  hg_hold_deadline() { local ENF; ENF=$( CUTOFF=$NA; eval "$(grep '^ENF=' "$P4")"; printf '%s' "$ENF" )
    [ -n "$ENF" ] && [ "$(grep -c 'PROMOTION DEADLINE ENFORCED' <<< "$OUTH")" = 1 ] && [ "$(grep -Fxc -- "$ENF" <<< "$OUTH")" = 1 ]; }
  t "host-gate --mode promote --not-after <now+3600> --access-hold $HOLD --host-state <fixture> as arm with no /run/afldb-access: exit 1" hg_hold_rc
  t "  ... exactly one 'REFUSE access hold $HOLD (host-gate): no access hold record: ... does not exist' line" hg_hold_refuse
  t "  ... zero ACCESS HOLD ENFORCED lines and 'HOST GATE REFUSED'" hg_hold_none
  t "  ... exactly one PROMOTION DEADLINE ENFORCED line, byte-equal to the ENF string P4 builds (release: PROMOTION DEADLINE ENFORCED not-after=<CUTOFF> not-reached)" hg_hold_deadline
  OUTP=$(hg "$CHK/deploy/release.mjs" --not-after "$NAP" --access-hold "$HOLD"); RCP=$?; printf '%s\n' "$OUTP" | sed 's/^/    past| /'
  hg_past() { [ "$RCP" = 1 ] && [ "$(grep -c 'PROMOTION DEADLINE ENFORCED' <<< "$OUTP")" = 0 ] && [ "$(grep -c '^release: REFUSE promotion deadline passed' <<< "$OUTP")" = 1 ] \
    && [ "$(grep -c 'ACCESS HOLD ENFORCED' <<< "$OUTP")" = 0 ]; }
  t "with --not-after in the past: exit 1, zero PROMOTION DEADLINE ENFORCED lines, one 'REFUSE promotion deadline passed' line, zero ACCESS HOLD ENFORCED lines" hg_past
else sk "host-gate access-hold refusal and past-deadline checks: /run/afldb-access/hold exists on this host or the caller is root (the checks need arm with no access hold)"; fi
OUTO=$(hg "$OREL" --not-after "$NA" --access-hold "$HOLD"); RCO=$?; printf '%s\n' "$OUTO" | sed 's/^/    old| /'; echo "  (the stale 17822b29 tool exited $RCO)"
old_none() { [ "$(grep -c 'ENFORCED' <<< "$OUTO")" = 0 ]; }
t "the stale 17822b29 release.mjs prints zero ENFORCED lines for the same arguments (P4 would STOP before promote: it fails closed on an old tool)" old_none
enf_vs_tool() { local efh toolh ef toold
  efh=$( HOLD_ID=$HOLD; eval "$(grep '^ENFH=' "$P4")"; printf '%s' "$ENFH" )
  toolh=$("$NODE" --input-type=module -e "import { accessHoldEnforcedLine as f } from 'file://$CREL'; process.stdout.write(f('$HOLD'))")
  ef=$( CUTOFF=$NA; eval "$(grep '^ENF=' "$P4")"; printf '%s' "$ENF" )
  toold=$("$NODE" --input-type=module -e "import { deadlineEnforcedLine as f } from 'file://$CREL'; process.stdout.write(f($NA))")
  echo "  P4: $efh | $ef"; [ -n "$toolh" ] && [ -n "$toold" ] && [ "$efh" = "release: $toolh" ] && [ "$ef" = "release: $toold" ]; }
t "P4's ENFH equals 'release: ' + CAND's accessHoldEnforcedLine(hold), and P4's ENF equals 'release: ' + deadlineEnforcedLine(cutoff)" enf_vs_tool

echo "-- N. r1-next-morning.sh (finding (d); Astra r1 MED 2): preserve, check, classify and close on fixtures in a private HOME, run from a private copy beside a p2 whose SITTING_DATE is a dated FIXTURE-NOT-APPROVED literal (re-dated per cycle; the owner's G0 path is not run here)"
# DEV FIXTURE dates throughout (no sitting date is approved; none is written into the repository). NMSHIP is the SHIPPED r1-next-morning.sh
# (run beside the SHIPPED r1-p2-ff.sh, whose SITTING_DATE is PENDING); NMS is the byte-identical copy run beside the fixture-dated p2.
NMSHIP=$S/r1-next-morning.sh; NFX=$W/nmfx; NMS=$NFX/r1-next-morning.sh; NH=$W/nmhome; mkdir -p "$NH" "$NFX"; AC=$NH/afldb-r9-accept; SDT=2026-12-09; ND1=2026-12-10; DEST=$NH/afldb-r9-accept-sitting-$SDT
cp "$NMSHIP" "$NMS"; cp "$S/r1-p2-ff.sh" "$NFX/r1-p2-ff.sh"
nm_date() { sed "s|^SITTING_DATE='[^']*'.*\$|SITTING_DATE='$1'   # FIXTURE-NOT-APPROVED|" "$S/r1-p2-ff.sh" > "$NFX/r1-p2-ff.sh.new" && mv "$NFX/r1-p2-ff.sh.new" "$NFX/r1-p2-ff.sh"; }   # re-date the fixture p2 (from the shipped bytes each time)
nm_diff() { local d; d=$(diff "$S/r1-p2-ff.sh" "$NFX/r1-p2-ff.sh"); [ "$(grep -c '^>' <<< "$d")" = 1 ] && [ "$(grep -c '^<' <<< "$d")" = 1 ] \
  && grep -qx "> SITTING_DATE='$1'   # FIXTURE-NOT-APPROVED" <<< "$d" && grep -q "^< SITTING_DATE='$SL'" <<< "$d" && cmp -s "$NMSHIP" "$NMS"; }
nmr() { NMO=$( ( cd "$W" && HOME=$1 bash "$NMS" "${@:2}" ) 2>&1 ); NMRC=$?; printf '%s\n' "$NMO" | sed 's/^/    | /'; }    # the fixture-dated copy
nmrs() { NMO=$( ( cd "$W" && HOME=$1 bash "$NMSHIP" "${@:2}" ) 2>&1 ); NMRC=$?; printf '%s\n' "$NMO" | sed 's/^/    | /'; }  # the shipped bytes
H32() { printf "$1%.0s" $(seq 1 32); }
# C8 r5: the G0 line ends with outcome= and the class (qualified endpoint here; the owner-held-copy class is tested by ../../cycle-20261230c/351/tests/rows-test.sh); preserve reads the sitting's own line
gol() { printf 'GATE ACCEPT RELEASE-G0 GO transport=production boot=%s access-epoch=%s pin-rev=X checker-rev=Y authority-record=Y wrapper-packet=Z owner-checks-at=1 reverify-at=2 version-at=3 verdict-at=%s confirm-at=5 checked-at=6 clock=c' "$(H32 c)" "$(H32 d)" "$1"; }   # VERDICT-AT
gpv() { printf 'OWNER VERDICT G0 PASS transport=production ssh=ssh.exe date=%s invocation=%s dump=%s sha256=%s dispatch=ok g0a-nonce=%s g0a-at=%s g0a-boot=%s g0a-access-epoch=%s offhost=ok g0b-nonce=%s g0b-at=%s outcome=pass qualification=pinned qual-sha256=%s' "$1" "$(H32 1)" "afldb_prod-${1//-/}-022003.dump" "$(printf %s "$1" | sha256sum | cut -c1-64)" "$(H32 4)" "$2" "$(H32 5)" "$(H32 6)" "$(H32 7)" "$2" "$(H32 8)$(H32 8)"; }   # DATE G0A-AT
gpass() { printf 'G0 PROD RESULT PASS\n%s\n' "$(gpv "$1" "$2")"; }   # DATE G0A-AT: a g0.txt body with its one OWNER VERDICT line
ev44() { printf 'BOOT-ID %s\nACCESS-EPOCH %s\nOWNER CHECKS RESULT PASS (%s)\n' "$(H32 "$1")" "$(H32 "$2")" "$3" > "$4"; }
nmsum() { (cd "$1" && find . -mindepth 1 | sort; find . -type f -exec sha256sum {} + | sort); }   # names and sha256 of everything under $1 (dotfiles, the marker, included)
lsm() { ls "$NH" | grep '^afldb-r9-accept-morning-' | tr '\n' ' '; }                               # the morning archives that exist under the private HOME
nm_date "$SDT"
t "fixture: r1-next-morning.sh is byte-identical to the shipped one, and the fixture p2 differs from the shipped r1-p2-ff.sh by exactly one line, SITTING_DATE='$SDT' # FIXTURE-NOT-APPROVED" nm_diff "$SDT"
nm_noac() { nmr "$NH" preserve "$SDT"; [ "$NMRC" = 1 ] && grep -q 'is not a directory: there is no sitting evidence to preserve' <<< "$NMO" && [ ! -e "$DEST" ]; }
t "preserve with no evidence directory (the date is the fixture p2's literal): exit 1, nothing moved" nm_noac
mkdir "$AC"; ev44 a b sitting "$AC/afldb-r9-4.4.txt"; ev44 a b sitting "$AC/afldb-r9-4.5.txt"; echo '== afldb-verify-call (sitting 4.6)' > "$AC/afldb-r9-4.6.txt"
gpass "$SDT" 2026-12-09T02:31:07Z > "$AC/g0.txt"; echo 'GATE ACCEPT RELEASE-G0 GO transport=production (the sitting)' > "$AC/accept.txt"; echo 0 > "$AC/accept.exit"
touch -d '2 hours ago' "$AC"/*; SH0=$(cd "$AC" && sha256sum -- * | sort)
# Astra r1 MED 2: preserve's date is bound to the staged r1-p2-ff.sh beside the script
nm_untouched() { [ "$(ls -A "$NH")" = afldb-r9-accept ] && [ "$(cd "$AC" && sha256sum -- * | sort)" = "$SH0" ] && [ ! -e "$AC/.r1-next-morning" ]; }
nm_ship() { nmrs "$NH" preserve "$SDT"; [ "$NMRC" = 2 ] && grep -qF "STOP $SDT is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE 'PENDING')" <<< "$NMO" \
  && grep -qF 'nothing was moved' <<< "$NMO" && ! grep -q '^NEXT-MORNING PRESERVED' <<< "$NMO" && nm_untouched; }
if [ $DATED = 0 ]; then t "the SHIPPED r1-next-morning.sh preserve $SDT (beside the shipped p2, SITTING_DATE 'PENDING'): exit 2, 'nothing was moved', the evidence directory untouched, no marker, nothing else created" nm_ship
else nm_ship_dated() { nmrs "$NH" preserve "$SDT"; [ "$NMRC" = 2 ] && grep -qF "STOP $SDT is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '$SL')" <<< "$NMO" && grep -qF 'nothing was moved' <<< "$NMO" && ! grep -q '^NEXT-MORNING PRESERVED' <<< "$NMO" && nm_untouched; }
  t "DATED: the SHIPPED r1-next-morning.sh preserve $SDT (a fixture date, beside the shipped p2, SITTING_DATE '$SL'): exit 2, 'nothing was moved', the evidence directory untouched, no marker, nothing else created" nm_ship_dated
  t "DATED: the fixture dates of the cycle-1 and month-end sections (2026-12-08..11, 2026-12-31, 2027-01-01) are none of them the shipped sitting date $SL" bash -c "case '$SL' in 2026-12-08|2026-12-09|2026-12-10|2026-12-11|2026-12-31|2027-01-01) exit 1;; esac"
fi
nm_wsd() { nmr "$NH" preserve "$1"; [ "$NMRC" = 2 ] && grep -qF "STOP $1 is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '$SDT')" <<< "$NMO" && grep -qF 'nothing was moved' <<< "$NMO" && nm_untouched; }
for d in 2026-12-08 2026-12-10; do t "preserve $d (a real date, but not the fixture p2's $SDT): exit 2, nothing moved, no marker" nm_wsd "$d"; done
nm_nop2() { mkdir -p "$W/nmfx-nop2" && cp "$NMSHIP" "$W/nmfx-nop2/" && NMO=$( ( cd "$W" && HOME=$NH bash "$W/nmfx-nop2/r1-next-morning.sh" preserve "$SDT" ) 2>&1 ); NMRC=$?; printf '%s\n' "$NMO" | sed 's/^/    | /'
  [ "$NMRC" = 2 ] && grep -qF "has SITTING_DATE 'unreadable'" <<< "$NMO" && grep -qF 'nothing was moved' <<< "$NMO" && nm_untouched; }
t "preserve with NO r1-p2-ff.sh beside the script: exit 2 (SITTING_DATE 'unreadable'), nothing moved" nm_nop2
nm_baddate() { nmr "$NH" preserve 2026-02-30; [ "$NMRC" = 2 ] && grep -q 'STOP usage' <<< "$NMO" && [ ! -e "$NH/afldb-r9-accept-sitting-2026-02-30" ] && [ -f "$AC/g0.txt" ]; }
t "preserve with an impossible date: exit 2, nothing moved" nm_baddate
nm_pres() { nmr "$NH" preserve "$SDT"; [ "$NMRC" = 0 ] && [ "$(cd "$DEST" && sha256sum -- * | sort)" = "$SH0" ] && [ "$(ls -A "$AC")" = .r1-next-morning ] && grep -q "^NEXT-MORNING PRESERVED $DEST (6 files" <<< "$NMO"; }
t "preserve $SDT: the sitting's six files moved byte-identical to afldb-r9-accept-sitting-$SDT; a NEW afldb-r9-accept holds only the marker" nm_pres
nm_pres2() { nmr "$NH" preserve "$SDT"; [ "$NMRC" = 1 ] && grep -q 'already holds a next-morning marker' <<< "$NMO" && [ "$(cd "$DEST" && sha256sum -- * | sort)" = "$SH0" ]; }
t "preserve again the same morning: exit 1, the preserved copy unchanged" nm_pres2
NH2=$W/nmhome2; mkdir -p "$NH2/afldb-r9-accept" "$NH2/afldb-r9-accept-sitting-$SDT"; echo keep > "$NH2/afldb-r9-accept-sitting-$SDT/x"; echo new > "$NH2/afldb-r9-accept/y"
nm_dest() { nmr "$NH2" preserve "$SDT"; [ "$NMRC" = 1 ] && grep -q 'already exists: the sitting.s evidence is never overwritten or merged' <<< "$NMO" && [ "$(cat "$NH2/afldb-r9-accept-sitting-$SDT/x")" = keep ] && [ "$(cat "$NH2/afldb-r9-accept/y")" = new ] && [ ! -e "$NH2/afldb-r9-accept/.r1-next-morning" ]; }
t "preserve when the destination already exists: exit 1, both directories untouched (never overwritten or merged)" nm_dest
sleep 1.2   # files below must be strictly newer than the marker (whole seconds)
nm_chk() { nmr "$NH" check; [ "$NMRC" = "$1" ] && grep -q -- "$2" <<< "$NMO" && { [ -z "${3:-}" ] || [ "$(grep -c -- "$3" <<< "$NMO")" = "${4:-1}" ]; }; }
t "check with nothing collected: EVIDENCE STOP, three MISSING, 'NOT a backup failure'" nm_chk 1 'NOT a backup failure' ' MISSING$' 3
cp -p "$DEST/afldb-r9-4.4.txt" "$DEST/afldb-r9-4.5.txt" "$DEST/afldb-r9-4.6.txt" "$AC/"
t "check with the sitting's files copied back (old mtimes): EVIDENCE STOP, three STALE (not newer than the marker)" nm_chk 1 'stale or missing OWNER evidence' 'STALE (not newer than the preserve marker)' 3
touch "$AC/afldb-r9-4.4.txt" "$AC/afldb-r9-4.5.txt" "$AC/afldb-r9-4.6.txt"
t "check with the sitting's bytes re-touched: EVIDENCE STOP, three STALE (byte-equal to the sitting's copy)" nm_chk 1 'stale or missing OWNER evidence' "STALE (byte-equal to the sitting's copy)" 3
echo 'OWNER CHECKS RESULT PASS' > "$AC/afldb-r9-4.4.txt"; ev44 c d morning "$AC/afldb-r9-4.5.txt"; echo '== afldb-verify-call (morning 4.6)' > "$AC/afldb-r9-4.6.txt"
t "check with a 4.4 that lacks the BOOT-ID / ACCESS-EPOCH lines: EVIDENCE STOP, MALFORMED" nm_chk 1 'NOT a backup failure' 'afldb-r9-4.4.txt MALFORMED' 1
ev44 c d morning "$AC/afldb-r9-4.4.txt"
t "check with this morning's 4.4, 4.5 and 4.6: EVIDENCE FRESH, exit 0" nm_chk 0 '^NEXT-MORNING EVIDENCE FRESH'
# Real-shaped gate files (DEV FIXTURE values): the checker's GO line, and the wrapper's G0 PASS line (OWNER-PROCEDURE ws-gate-g0). Astra r1: a PASS
# needs g0.txt to hold exactly ONE line that begins "OWNER VERDICT ", the PASS form, with exactly one date= equal to the date classified
# and g0a-at= equal to the GO's verdict-at=.
VAT=2026-12-10T02:31:07Z   # DEV FIXTURE: the GO line's verdict-at= and the wrapper line's g0a-at= (and g0b-at=)
GOL=$(gol "$VAT"); GOK=$(gpass 2026-12-10 "$VAT")
gx() { if grep -q "^OWNER VERDICT G0 PASS" "$1/g0.txt"; then echo 0; else echo 1; fi > "$1/g0.exit"; }   # the wrapper's own exit code, as ws-gate-g0 keeps it
nm_clsx() { # CLASSIFY-DATE EXIT TEXT G0-TEXT ACCEPT-LAST-LINE ACCEPT-EXIT: a refusal never prints a RESULT PASS line
  printf '%s\n' "$4" > "$AC/g0.txt"; gx "$AC"; printf 'ACCEPT owner-checks PASS\n%s\n' "$5" > "$AC/accept.txt"; echo "$6" > "$AC/accept.exit"
  nmr "$NH" classify "$1"; [ "$NMRC" = "$2" ] && grep -q -- "$3" <<< "$NMO" && { [ "$2" = 0 ] || ! grep -q '^NEXT-MORNING RESULT PASS' <<< "$NMO"; } \
    && case $2 in 0) [ "$(tail -n 1 <<< "$NMO")" = 'NEXT-MORNING OUTCOME PASS' ];; 1) tail -n 1 <<< "$NMO" | grep -qE '^NEXT-MORNING OUTCOME (FAIL|STOP|NOT-JUDGED|MISSING-EVIDENCE|INVALID-EVIDENCE|EXECUTION-FAILURE)$';; esac; }
nm_cls() { nm_clsx 2026-12-10 "$@"; }   # EXIT TEXT G0-TEXT ACCEPT-LAST-LINE ACCEPT-EXIT, at the derived next morning (sitting 2026-12-09)
nm_cls_none() { rm -f "$AC/g0.txt" "$AC/g0.exit" "$AC/accept.txt" "$AC/accept.exit"; nmr "$NH" classify 2026-12-10; [ "$NMRC" = 1 ] && grep -q '^NEXT-MORNING RESULT EVIDENCE: .*g0.txt is missing' <<< "$NMO"; }
t "classify before the gate ran: RESULT EVIDENCE (missing), NOT a backup failure" nm_cls_none
G0FAIL=$'FAIL scheduled origin unproven: /example/published/afldb_prod-20261210-022000.dump has 3997 bytes, the seal says 3996\nG0 PROD RESULT FAIL: STOP, the release is deferred, production unchanged\nAFLDB-VERIFY RESULT G0 STOP nonce=n host=afldb-prod\nOWNER VERDICT G0 STOP transport=production date=2026-12-10 step=G0a nonce=n exit=1 reason="the production verifier answered STOP" outcome=fail qualification=pinned qual-sha256='"$(H32 8)$(H32 8)"
t "classify GO (exit 0, checker-rev=, authority-record=, wrapper-packet=) with ONE real-shaped OWNER VERDICT G0 PASS line (date=2026-12-10, g0a-at= the GO's verdict-at=): RESULT PASS, exit 0" nm_cls 0 '^NEXT-MORNING RESULT PASS: GATE ACCEPT RELEASE-G0 GO' "$GOK" "$GOL" 0
t "  ... and it names the derived next morning and the verdict date" nm_cls 0 'for 2026-12-10 (the next morning of the sitting 2026-12-09; G0 verdict date=2026-12-10), are accepted' "$GOK" "$GOL" 0
t "classify a GO line WITHOUT wrapper-packet= (an older checker): not PASS (UNCLASSIFIED)" nm_cls 1 '^NEXT-MORNING RESULT UNCLASSIFIED' "$GOK" "${GOL/ wrapper-packet=Z/}" 0
t "classify a GO line with exit 1: not PASS" nm_cls 1 '^NEXT-MORNING RESULT UNCLASSIFIED' "$GOK" "$GOL" 1
# Astra r1 MED 2: the requested date is the DERIVED next calendar date of the marker's sitting; a PASS is bound to it by the verdict line.
nm_clswrong() { # REQUESTED DERIVED SITTING G0-TEXT GO-LINE: a perfectly good PASS set, but the requested date is not the derived one
  printf '%s\n' "$4" > "$AC/g0.txt"; gx "$AC"; printf 'ACCEPT owner-checks PASS\n%s\n' "$5" > "$AC/accept.txt"; echo 0 > "$AC/accept.exit"
  local b; b=$(nmsum "$AC"); nmr "$NH" classify "$1"
  [ "$NMRC" = 2 ] && grep -qF "STOP classify $1: the next morning of the preserved sitting $3 (marker $AC/.r1-next-morning) is $2, and classify takes exactly that date (the gate's G0DATE); nothing was classified" <<< "$NMO" \
    && ! grep -q 'NEXT-MORNING RESULT' <<< "$NMO" && [ "$(nmsum "$AC")" = "$b" ]; }
for d in 2026-12-11 2026-12-09 2026-12-08; do t "classify $d (a real date, not the derived 2026-12-10) over a complete PASS set: exit 2, 'nothing was classified', no RESULT line, the files untouched" nm_clswrong "$d" 2026-12-10 "$SDT" "$GOK" "$GOL"; done
nm_clsfmt() { local b; b=$(nmsum "$AC"); nmr "$NH" classify "$1"; [ "$NMRC" = 2 ] && grep -q '^STOP usage: classify' <<< "$NMO" && ! grep -q 'NEXT-MORNING RESULT' <<< "$NMO" && [ "$(nmsum "$AC")" = "$b" ]; }
for d in 2026-12-32 2026-13-10 tomorrow; do t "classify $d (not a date): exit 2, usage, the files untouched" nm_clsfmt "$d"; done
t "classify a valid GO whose OWNER VERDICT date= is the NEXT day (2026-12-11): RESULT WRONG-DATE, exit 1, never a PASS" nm_cls 1 '^NEXT-MORNING RESULT WRONG-DATE: the gate accepted a G0 verdict for 2026-12-11, not 2026-12-10 (the next morning of the sitting 2026-12-09)' "$(gpass 2026-12-11 "$VAT")" "$GOL" 0
t "classify a valid GO whose OWNER VERDICT date= is the SITTING day (2026-12-09): RESULT WRONG-DATE, exit 1" nm_cls 1 '^NEXT-MORNING RESULT WRONG-DATE: the gate accepted a G0 verdict for 2026-12-09, not 2026-12-10' "$(gpass 2026-12-09 "$VAT")" "$GOL" 0
t "classify a GO whose g0.txt verdict line has NO date= field: RESULT EVIDENCE 'the GO cannot be bound to 2026-12-10' (0 date= fields), exit 1" nm_cls 1 "^NEXT-MORNING RESULT EVIDENCE: the GO cannot be bound to 2026-12-10: g0.txt has 1 line(s) beginning 'OWNER VERDICT' with 0 date= field(s)" "$(sed 's/ date=2026-12-10//' <<< "$GOK")" "$GOL" 0
t "classify a GO whose g0.txt verdict line has TWO date= fields: RESULT EVIDENCE (2 date= fields), exit 1" nm_cls 1 "^NEXT-MORNING RESULT EVIDENCE: the GO cannot be bound to 2026-12-10: g0.txt has 1 line(s) beginning 'OWNER VERDICT' with 2 date= field(s)" "$(sed 's/ date=2026-12-10/ date=2026-12-10 date=2026-12-10/' <<< "$GOK")" "$GOL" 0
t "classify a GO whose g0.txt holds TWO lines beginning 'OWNER VERDICT ': RESULT EVIDENCE (2 lines), exit 1" nm_cls 1 "^NEXT-MORNING RESULT EVIDENCE: the GO cannot be bound to 2026-12-10: g0.txt has 2 line(s) beginning 'OWNER VERDICT'" "$GOK"$'\n'"$(gpv 2026-12-10 "$VAT")" "$GOL" 0
t "classify a GO whose g0a-at= differs from the GO's verdict-at= by one second: RESULT EVIDENCE 'not the verdict the checker accepted', exit 1" nm_cls 1 "^NEXT-MORNING RESULT EVIDENCE: g0.txt is not the verdict the checker accepted (g0a-at=2026-12-10T02:31:08Z, the GO line's verdict-at=$VAT)" "$(gpass 2026-12-10 2026-12-10T02:31:08Z)" "$GOL" 0
t "classify a GO whose verdict line has NO g0a-at=: RESULT EVIDENCE 'not the verdict the checker accepted' (g0a-at=none), exit 1" nm_cls 1 "^NEXT-MORNING RESULT EVIDENCE: g0.txt is not the verdict the checker accepted (g0a-at=none," "$(sed 's/ g0a-at=[^ ]*//' <<< "$GOK")" "$GOL" 0
t "classify a GO line with NO verdict-at=: RESULT EVIDENCE 'not the verdict the checker accepted' (verdict-at=none), exit 1" nm_cls 1 "not the verdict the checker accepted (g0a-at=$VAT, the GO line's verdict-at=none)" "$GOK" "${GOL/ verdict-at=$VAT/}" 0
t "classify a GO beside a WRAPPER STOP verdict line (date= right, but not an OWNER VERDICT G0 PASS): RESULT EVIDENCE 'cannot be bound', exit 1" nm_cls 1 "^NEXT-MORNING RESULT EVIDENCE: the GO cannot be bound to 2026-12-10" 'OWNER VERDICT G0 STOP transport=production date=2026-12-10 step=G0a nonce=n exit=1 reason="x"' "$GOL" 0
t "classify a GO beside an OWNER VERDICT G0 PASS of another transport (transport=lan): RESULT EVIDENCE 'cannot be bound', exit 1" nm_cls 1 "^NEXT-MORNING RESULT EVIDENCE: the GO cannot be bound to 2026-12-10" "$(sed 's/transport=production/transport=lan/' <<< "$GOK")" "$GOL" 0
t "classify a real-shaped G0 backup FAIL (r8 verify-final log form) with the wrapper's STOP: RESULT BACKUP FAILURE (an ISSUE-352 incident)" nm_cls 1 '^NEXT-MORNING RESULT BACKUP FAILURE' "$G0FAIL" 'GATE ACCEPT RELEASE-G0 NO-GO failed=verdict reason="verdict: G0 STOP"' 1
t "classify FAIL lines WITHOUT the wrapper's authenticated STOP verdict: not a backup failure (UNCLASSIFIED; the owner reads it)" nm_cls 1 '^NEXT-MORNING RESULT UNCLASSIFIED' "$(head -n 2 <<< "$G0FAIL")" 'GATE ACCEPT RELEASE-G0 NO-GO failed=verdict reason="x"' 1
t "classify a wrapper date refusal (usage: afldb-verify-call.sh ...): RESULT BLOCKED, not a backup failure" nm_cls 1 '^NEXT-MORNING RESULT BLOCKED' 'usage: afldb-verify-call.sh [--known-hosts <file>] ... g0 <date> | a2 accepted ...' 'GATE ACCEPT RELEASE-G0 NO-GO failed=verdict reason="x"' 1
t "classify a core date refusal (STOP usage: <YYYY-MM-DD Melbourne date ...): RESULT BLOCKED" nm_cls 1 '^NEXT-MORNING RESULT BLOCKED' 'STOP usage: <YYYY-MM-DD Melbourne date of the run, 2026-11-24..29>' 'GATE ACCEPT RELEASE-G0 NO-GO failed=verdict reason="x"' 1
t "classify no qualified off-host endpoint: RESULT BLOCKED" nm_cls 1 '^NEXT-MORNING RESULT BLOCKED' 'OWNER VERDICT G0 STOP transport=production date=2026-12-10 step=g0b reason="no qualified off-host endpoint is pinned" outcome=not-judged qualification=none qual-sha256=none' 'GATE ACCEPT RELEASE-G0 NO-GO failed=verdict reason="x"' 1
t "classify NO-GO on owner-evidence parts only (owner-checks,fresh): RESULT EVIDENCE, NOT a backup failure" nm_cls 1 '^NEXT-MORNING RESULT EVIDENCE: NO-GO on owner-evidence parts only (failed=owner-checks,fresh)' 'G0 PROD RESULT PASS' 'GATE ACCEPT RELEASE-G0 NO-GO failed=owner-checks,fresh reason="x"' 1
t "classify NO-GO failed=verdict with no recognised G0 text: UNCLASSIFIED" nm_cls 1 '^NEXT-MORNING RESULT UNCLASSIFIED' 'something else' 'GATE ACCEPT RELEASE-G0 NO-GO failed=verdict reason="x"' 1
touch -d '3 hours ago' "$AC/g0.txt" "$AC/accept.txt" "$AC/accept.exit"
nm_cls_old() { nmr "$NH" classify 2026-12-10; [ "$NMRC" = 1 ] && grep -q '^NEXT-MORNING RESULT EVIDENCE: .* older than the marker' <<< "$NMO"; }
t "classify gate files older than the marker (the sitting's, say): RESULT EVIDENCE, never a PASS" nm_cls_old
nm_kept() { [ "$(cd "$DEST" && sha256sum -- * | sort)" = "$SH0" ]; }
t "the preserved sitting evidence is still byte-identical after every check and classify" nm_kept
# re-pin r2 (independent review R2-002): close retires the cycle, so a second sitting's cycle starts clean
nm_close_bad() { nmr "$NH" close 2026-02-30; [ "$NMRC" = 2 ] && grep -q 'STOP usage: close' <<< "$NMO" && [ -f "$AC/.r1-next-morning" ]; }
t "close with an impossible date: exit 2, nothing moved" nm_close_bad
# Astra r1 MED 2: close takes exactly the derived next calendar date too; a wrong date moves nothing and makes no archive directory.
nm_closewrong() { # REQUESTED DERIVED SITTING: exit 2, the STOP text, the morning directory (marker included) byte-identical, no new afldb-r9-accept-morning-* directory
  local b m; b=$(nmsum "$AC"); m=$(lsm); nmr "$NH" close "$1"
  [ "$NMRC" = 2 ] && grep -qF "STOP close $1: the next morning of the preserved sitting $3 (marker $AC/.r1-next-morning) is $2, and close takes exactly that date (the gate's G0DATE); nothing was moved" <<< "$NMO" \
    && [ -f "$AC/.r1-next-morning" ] && [ "$(nmsum "$AC")" = "$b" ] && [ "$(lsm)" = "$m" ] && ! grep -q '^NEXT-MORNING CLOSED' <<< "$NMO"; }
t "close $SDT (the sitting day itself, not after it): exit 2 naming the derived 2026-12-10, nothing moved, no archive directory" nm_closewrong "$SDT" 2026-12-10 "$SDT"
for d in 2026-12-11 2026-12-17; do t "close $d (a real date, not the derived 2026-12-10): exit 2, 'nothing was moved', the morning directory (marker included) byte-identical, no afldb-r9-accept-morning-* created" nm_closewrong "$d" 2026-12-10 "$SDT"; done
t "no afldb-r9-accept-morning-* directory exists after the refused closes" bash -c "[ -z \"\$(ls '$NH' | grep '^afldb-r9-accept-morning-')\" ]"
MD1=$NH/afldb-r9-accept-morning-2026-12-10; SHM=$(nmsum "$AC")
nm_close() { nmr "$NH" close 2026-12-10; [ "$NMRC" = 0 ] && grep -q "^NEXT-MORNING CLOSED $MD1 (sitting $SDT, [0-9]* files incl. the marker" <<< "$NMO" && [ ! -e "$AC" ] && [ "$(nmsum "$MD1")" = "$SHM" ] && nm_kept \
  && [ "$(lsm)" = "afldb-r9-accept-morning-2026-12-10 " ]; }
t "close 2026-12-10 (the derived date): the morning's directory, marker included, moved byte-identical to EXACTLY $MD1 (the only archive); no afldb-r9-accept is left; the sitting copy unchanged" nm_close
nm_close2() { nmr "$NH" close 2026-12-10; [ "$NMRC" = 1 ] && grep -q 'holds no next-morning marker: nothing to close' <<< "$NMO" && [ "$(nmsum "$MD1")" = "$SHM" ]; }
t "close again: exit 1 (there is no afldb-r9-accept), the closed copy unchanged" nm_close2
SDT2=2026-12-16; { [ "$SL" != "$SDT2" ] && [ "$SL" != 2026-12-17 ]; } || SDT2=2026-12-22   # DATED PACKET: the cycle-2 fixture day is never the shipped sitting date
ND2=$(date -u -d "$SDT2 + 1 day" +%F); nm_date "$SDT2"   # cycle 2: the fixture p2 is re-dated (it is the P2 that ran at THIS sitting)
t "fixture re-dated for cycle 2: still exactly one line differs from the shipped r1-p2-ff.sh, SITTING_DATE='$SDT2' # FIXTURE-NOT-APPROVED" nm_diff "$SDT2"
mkdir -p "$AC"; ev44 e f sitting2 "$AC/afldb-r9-4.4.txt"; ev44 e f sitting2 "$AC/afldb-r9-4.5.txt"; echo '== afldb-verify-call (sitting 2 4.6)' > "$AC/afldb-r9-4.6.txt"
nm_oldsd() { local b; b=$(nmsum "$AC"); nmr "$NH" preserve "$SDT"; [ "$NMRC" = 2 ] && grep -qF "STOP $SDT is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '$SDT2')" <<< "$NMO" \
  && [ "$(nmsum "$AC")" = "$b" ] && [ ! -e "$AC/.r1-next-morning" ] && [ ! -e "$NH/afldb-r9-accept-sitting-$SDT2" ]; }
t "cycle 2: preserve with cycle 1's date $SDT (the fixture p2 now says $SDT2): exit 2, the new evidence directory untouched, no marker" nm_oldsd
nm_cyc2() { nmr "$NH" preserve "$SDT2"; [ "$NMRC" = 0 ] && [ -f "$NH/afldb-r9-accept-sitting-$SDT2/afldb-r9-4.6.txt" ] && [ "$(ls -A "$AC")" = .r1-next-morning ] && grep -qx "sitting=$SDT2" "$AC/.r1-next-morning" \
  && [ "$(nmsum "$MD1")" = "$SHM" ] && nm_kept; }
t "a second cycle (the owner's mkdir -p makes a fresh afldb-r9-accept for sitting $SDT2): preserve works, the marker names $SDT2, cycle 1's morning record and sitting copy unchanged" nm_cyc2
nm_cyc2chk() { nmr "$NH" check; [ "$NMRC" = 1 ] && [ "$(grep -c ' MISSING$' <<< "$NMO")" = 3 ]; }
t "the second cycle's check sees only its own new directory: EVIDENCE STOP, three MISSING (cycle 1's files cannot count)" nm_cyc2chk
mkdir -p "$NH/afldb-r9-accept-morning-$ND2"
nm_close_exists() { local b; b=$(nmsum "$AC"); nmr "$NH" close "$ND2"; [ "$NMRC" = 1 ] && grep -q 'already exists: never overwritten or merged' <<< "$NMO" && [ -f "$AC/.r1-next-morning" ] && [ "$(nmsum "$AC")" = "$b" ] && [ -z "$(ls -A "$NH/afldb-r9-accept-morning-$ND2")" ]; }
t "close $ND2 (the derived date) when the morning destination already exists: exit 1, nothing moved, the existing directory untouched" nm_close_exists
rmdir "$NH/afldb-r9-accept-morning-$ND2"
nm_close2ok() { nmr "$NH" close "$ND2"; [ "$NMRC" = 0 ] && grep -q "^NEXT-MORNING CLOSED $NH/afldb-r9-accept-morning-$ND2 (sitting $SDT2, " <<< "$NMO" && [ -f "$NH/afldb-r9-accept-morning-$ND2/.r1-next-morning" ] && [ ! -e "$AC" ]; }
t "close $ND2 once the decoy is removed: the archive is exactly $NH/afldb-r9-accept-morning-$ND2, no afldb-r9-accept left (cycle 2 closed)" nm_close2ok

if [ $DATED = 1 ]; then   # DATED PACKET: the SHIPPED r1-next-morning.sh beside the SHIPPED dated r1-p2-ff.sh (SITTING_DATE '$SL'), no fixture copy
  NHD=$W/nmhome-shipped; ACD=$NHD/afldb-r9-accept; mkdir -p "$ACD"; VATD=$(dshift "$SL" 1)T02:31:07Z
  SLN=$(dshift "$SL" 1); SLNA=$(nextday_awk "$SL"); SLO=$(dshift "$SL" -1); SLN2=$(dshift "$SL" 2)
  nmrd() { NMO=$( ( cd "$W" && HOME=$NHD bash "$NMSHIP" "$@" ) 2>&1 ); NMRC=$?; printf '%s\n' "$NMO" | sed 's/^/    | /'; }
  echo "  shipped dated p2: SITTING_DATE $SL; derived next morning $SLN (GNU date) = $SLNA (plain arithmetic); neighbours $SLO, $SLN2"
  t "DATED: the derived next morning of $SL is $SLN by GNU date and $SLNA by plain arithmetic (month and year ends included), the day before is $SLO (its next day is $SL), $SLN2 is two days on, and none is $SL" bash -c "[ '$SLN' = '$SLNA' ] && [ '$SLN' != '$SL' ] && [ '$SLO' != '$SL' ] && [ '$(nextday_awk "$SLO")' = '$SL' ] && [ '$(nextday_awk "$SLN")' = '$SLN2' ]"
  ev44 a b sittingD "$ACD/afldb-r9-4.4.txt"; ev44 a b sittingD "$ACD/afldb-r9-4.5.txt"; echo '== afldb-verify-call (sitting D 4.6)' > "$ACD/afldb-r9-4.6.txt"
  gpass "$SL" "${SL}T02:31:07Z" > "$ACD/g0.txt"; echo 'GATE ACCEPT RELEASE-G0 GO transport=production (the sitting)' > "$ACD/accept.txt"; echo 0 > "$ACD/accept.exit"
  touch -d '2 hours ago' "$ACD"/*; SHD=$(cd "$ACD" && sha256sum -- * | sort)
  nmd_untouched() { [ "$(ls -A "$NHD")" = afldb-r9-accept ] && [ "$(cd "$ACD" && sha256sum -- * | sort)" = "$SHD" ] && [ ! -e "$ACD/.r1-next-morning" ]; }
  nmd_pwrong() { nmrd preserve "$1"; [ "$NMRC" = 2 ] && grep -qF "STOP $1 is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '$SL')" <<< "$NMO" && grep -qF 'nothing was moved' <<< "$NMO" && nmd_untouched; }
  for d in "$SLO" "$SLN" "$SLN2" 2026-12-08; do [ "$d" = "$SL" ] || t "DATED shipped: preserve $d (a real date, not the shipped p2's $SL): exit 2, nothing moved, no marker" nmd_pwrong "$d"; done
  nmd_pok() { nmrd preserve "$SL"; [ "$NMRC" = 0 ] && grep -q "^NEXT-MORNING PRESERVED $NHD/afldb-r9-accept-sitting-$SL (6 files" <<< "$NMO" && grep -qx "sitting=$SL" "$ACD/.r1-next-morning" \
    && [ "$(cd "$NHD/afldb-r9-accept-sitting-$SL" && sha256sum -- * | sort)" = "$SHD" ]; }
  t "DATED shipped: preserve $SL (the shipped p2's own literal): exit 0, the six files moved byte-identical to afldb-r9-accept-sitting-$SL, the marker names $SL" nmd_pok
  sleep 1.2   # the gate files below must be strictly newer than the marker
  GOLD=$(gol "$VATD"); GOKD=$(gpass "$SLN" "$VATD")
  nmd_clsx() { # CLASSIFY-DATE: the gate files are written first, so the date check alone decides
    printf '%s\n' "$GOKD" > "$ACD/g0.txt"; gx "$ACD"; printf 'ACCEPT owner-checks PASS\n%s\n' "$GOLD" > "$ACD/accept.txt"; echo 0 > "$ACD/accept.exit"; nmrd classify "$1"; }
  nmd_cwrong() { local b; b=$(cd "$ACD" && find . -mindepth 1 | sort; cd "$ACD" && find . -type f -exec sha256sum {} + | sort); nmd_clsx "$1"
    [ "$NMRC" = 2 ] && grep -qF "STOP classify $1: the next morning of the preserved sitting $SL (marker $ACD/.r1-next-morning) is $SLN, and classify takes exactly that date (the gate's G0DATE); nothing was classified" <<< "$NMO" && ! grep -q 'NEXT-MORNING RESULT' <<< "$NMO"; }
  for d in "$SL" "$SLO" "$SLN2"; do t "DATED shipped: classify $d (a real date, not the derived $SLN) over a complete PASS set: exit 2, 'nothing was classified', no RESULT line" nmd_cwrong "$d"; done
  nmd_cok() { nmd_clsx "$SLN"; [ "$NMRC" = 0 ] && grep -q '^NEXT-MORNING RESULT PASS: GATE ACCEPT RELEASE-G0 GO' <<< "$NMO" && grep -qF "for $SLN (the next morning of the sitting $SL; G0 verdict date=$SLN), are accepted" <<< "$NMO"; }
  t "DATED shipped: classify $SLN (the derived next morning) over a GO and ONE OWNER VERDICT G0 PASS (date=$SLN): RESULT PASS, exit 0, names $SLN and the sitting $SL" nmd_cok
  nmd_xwrong() { local b; b=$(ls "$NHD" | tr '\n' ' '); nmrd close "$1"; [ "$NMRC" = 2 ] && grep -qF "STOP close $1: the next morning of the preserved sitting $SL (marker $ACD/.r1-next-morning) is $SLN, and close takes exactly that date (the gate's G0DATE); nothing was moved" <<< "$NMO" \
    && [ -f "$ACD/.r1-next-morning" ] && [ "$(ls "$NHD" | tr '\n' ' ')" = "$b" ] && ! grep -q '^NEXT-MORNING CLOSED' <<< "$NMO"; }
  for d in "$SL" "$SLO" "$SLN2"; do t "DATED shipped: close $d (a real date, not the derived $SLN): exit 2, 'nothing was moved', the morning directory (marker included) in place, no archive created" nmd_xwrong "$d"; done
  nmd_xok() { nmrd close "$SLN"; [ "$NMRC" = 0 ] && grep -q "^NEXT-MORNING CLOSED $NHD/afldb-r9-accept-morning-$SLN (sitting $SL, " <<< "$NMO" && [ ! -e "$ACD" ] && [ -f "$NHD/afldb-r9-accept-morning-$SLN/.r1-next-morning" ] \
    && [ "$(ls "$NHD" | tr '\n' ' ')" = "afldb-r9-accept-morning-$SLN afldb-r9-accept-sitting-$SL " ]; }
  t "DATED shipped: close $SLN (the derived date): the morning's directory moved to EXACTLY afldb-r9-accept-morning-$SLN, no afldb-r9-accept left, the sitting copy kept" nmd_xok
fi

# Month-end cycle (DEV FIXTURE sitting 2026-12-31): the next morning is 2027-01-01 (month and year roll over), derived, never typed.
echo "  month-end cycle: fixture p2 SITTING_DATE 2026-12-31, its derived next morning 2027-01-01"
SDT3=2026-12-31; ND3=2027-01-01; DEST3=$NH/afldb-r9-accept-sitting-$SDT3; MD3=$NH/afldb-r9-accept-morning-$ND3; VAT3=2027-01-01T02:31:07Z; nm_date "$SDT3"
t "fixture re-dated for the month-end cycle: exactly one differing line, SITTING_DATE='$SDT3' # FIXTURE-NOT-APPROVED" nm_diff "$SDT3"
mkdir -p "$AC"; ev44 1 2 sitting3 "$AC/afldb-r9-4.4.txt"; ev44 1 2 sitting3 "$AC/afldb-r9-4.5.txt"; echo '== afldb-verify-call (sitting 3 4.6)' > "$AC/afldb-r9-4.6.txt"
gpass "$SDT3" 2026-12-31T02:31:07Z > "$AC/g0.txt"; touch -d '2 hours ago' "$AC"/*
nm_pres3() { nmr "$NH" preserve "$SDT3"; [ "$NMRC" = 0 ] && [ -f "$DEST3/afldb-r9-4.6.txt" ] && grep -qx "sitting=$SDT3" "$AC/.r1-next-morning" && [ "$(ls -A "$AC")" = .r1-next-morning ]; }
t "month-end: preserve $SDT3 (= the fixture p2 literal): the sitting's files moved to afldb-r9-accept-sitting-$SDT3, the marker names $SDT3" nm_pres3
sleep 1.2   # this morning's files must be strictly newer than the marker
ev44 3 4 morning3 "$AC/afldb-r9-4.4.txt"; ev44 3 4 morning3 "$AC/afldb-r9-4.5.txt"; echo '== afldb-verify-call (morning 3 4.6)' > "$AC/afldb-r9-4.6.txt"
t "month-end: check with this morning's 4.4, 4.5 and 4.6: EVIDENCE FRESH, exit 0" nm_chk 0 '^NEXT-MORNING EVIDENCE FRESH'
GOL3=$(gol "$VAT3"); GOK3=$(gpass "$ND3" "$VAT3")
t "month-end: classify $ND3 (derived from $SDT3) with a GO and ONE OWNER VERDICT G0 PASS (date=$ND3, g0a-at= the GO's verdict-at=): RESULT PASS, exit 0" nm_clsx "$ND3" 0 '^NEXT-MORNING RESULT PASS: GATE ACCEPT RELEASE-G0 GO' "$GOK3" "$GOL3" 0
t "  ... naming 2027-01-01 as the next morning of the sitting 2026-12-31" nm_clsx "$ND3" 0 "for 2027-01-01 (the next morning of the sitting 2026-12-31; G0 verdict date=2027-01-01), are accepted" "$GOK3" "$GOL3" 0
for d in 2027-01-02 2026-12-31 2027-02-01; do t "month-end: classify $d over a complete PASS set: exit 2 naming the derived 2027-01-01, 'nothing was classified', no RESULT line, files untouched" nm_clswrong "$d" "$ND3" "$SDT3" "$GOK3" "$GOL3"; done
for d in 2026-12-32 2027-00-01; do t "month-end: classify $d (not a date; the naive day+1 of 2026-12-31): exit 2, usage, files untouched" nm_clsfmt "$d"; done
t "month-end: a GO whose verdict date= is 2026-12-31 (the sitting day) is WRONG-DATE for $ND3, exit 1" nm_clsx "$ND3" 1 "^NEXT-MORNING RESULT WRONG-DATE: the gate accepted a G0 verdict for 2026-12-31, not 2027-01-01 (the next morning of the sitting 2026-12-31)" "$(gpass 2026-12-31 "$VAT3")" "$GOL3" 0
for d in 2027-01-02 2026-12-31 2027-02-01; do t "month-end: close $d: exit 2 naming the derived 2027-01-01, nothing moved, no archive created" nm_closewrong "$d" "$ND3" "$SDT3"; done
nm_close3() { nmr "$NH" close "$ND3"; [ "$NMRC" = 0 ] && grep -q "^NEXT-MORNING CLOSED $MD3 (sitting $SDT3, [0-9]* files incl. the marker" <<< "$NMO" && [ -d "$MD3" ] && [ -f "$MD3/.r1-next-morning" ] && [ -f "$MD3/g0.txt" ] && [ ! -e "$AC" ] && [ -f "$DEST3/afldb-r9-4.4.txt" ] \
  && [ "$(lsm)" = "afldb-r9-accept-morning-2026-12-10 afldb-r9-accept-morning-$ND2 afldb-r9-accept-morning-2027-01-01 " ]; }
t "month-end: close $ND3 (the derived date): the archive is exactly $MD3 (the third and only new archive), the marker and gate files inside, no afldb-r9-accept left, the sitting copy kept" nm_close3

echo "-- R. r1-ready.sh (finding (f); Astra r1 MED 3): the shipped bytes STOP on every pending input; a FIXTURE-NOT-APPROVED copy with every input filled PASSes (input 4 = ONE complete RUNBOOK section 6 statement); no network"
RH=$W/rhome; mkdir -p "$RH"   # a private HOME for r1-ready.sh: no next-morning marker unless a test makes one
rdorigin() { # CK (C8 r6, A10): give the fixture clone an origin of its own holding exactly its refs/remotes/origin/* (main = its HEAD), as after a fetch
  [ -d "$1/.git" ] || return 0; local o=$1.origin.git; [ -d "$o" ] || { git init -q --bare "$o" && printf '%s\n' "$1/.git/objects" > "$o/objects/info/alternates" && git -C "$1" remote add origin "$o"; } || return 1
  git -C "$1" update-ref refs/remotes/origin/main HEAD; git -C "$o" for-each-ref --format='delete %(refname)' refs/heads/ | git -C "$o" update-ref --stdin
  git -C "$1" for-each-ref --format='create refs/heads/%(refname:lstrip=3) %(objectname)' refs/remotes/origin/ | git -C "$o" update-ref --stdin; }
rdy() { rdorigin "$2" || { echo "STOP fixture origin for $2"; exit 1; }
  RDO=$( ( cd "$W" && env HOME="$RH" PATH="$SHIM:$PATH" ${RDENV:-} bash "$@" ) 2>&1 ); RDRC=$?; printf '%s\n' "$RDO" | sed 's/^/    | /'; }   # RDENV: extra NAME=VALUE for the caller's environment
ckg() { git -C "$1" add -A && git -C "$1" -c user.name=d4-rehearsal -c user.email=d4-rehearsal@invalid commit -q --allow-empty -m "$2"; }
PK=docs/v2/evidence/release-18a018d6-successor-20261201; R7X=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128; R9X=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128; R8X=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128
# The bundle carries no packet commit, so a fixture owner clone CKS holds (1) an OLDER re-pin's manifest, SREVO, then (2) exactly the
# staged bytes, SREVS. r1-ready.sh (re-pin r2, R2-001) must bind its SREV4 and digest arguments to the staged directory.
# C8 (row 0 input 8, refs; added c1226): CK's HEAD must descend from CAND and differ from it in src/db/migrations by exactly migration 120. A fixture clone
# therefore starts at BASE (= <T>) with borrowed objects and BASE's REAL src/db/migrations; the rest of BASE's tree is left out.
ckbase() { git init -q "$1" && printf '%s\n' "$W/origin.git/objects" > "$1/.git/objects/info/alternates" && git -C "$1" update-ref HEAD "$BASE" \
  && git -C "$1" read-tree --prefix=src/db/migrations/ "$BASE:src/db/migrations" && git -C "$1" checkout-index -a || { echo "STOP fixture clone $1"; exit 1; }; }
CKS=$W/cks; ckbase "$CKS"; mkdir -p "$CKS/$PK/scripts"; sed 's/^[0-9a-f]/0/' "$S/SHA256SUMS" > "$CKS/$PK/scripts/SHA256SUMS"; ckg "$CKS" 'FIXTURE an older re-pin'
SREVO=$(git -C "$CKS" rev-parse HEAD); OLDMAN=$(sha256sum < "$CKS/$PK/scripts/SHA256SUMS" | cut -c1-64)
cp -a "$S"/. "$CKS/$PK/scripts"/; ckg "$CKS" 'FIXTURE the staged scripts'; SREVS=$(git -C "$CKS" rev-parse HEAD); MANS=$(sha256sum < "$S/SHA256SUMS" | cut -c1-64)
# DATED PACKET: what r1-ready.sh reports on the SHIPPED bytes depends on the shipped literals. PENDING: sitting-date and window are PENDING inputs (five pending).
# DATED: sitting-date, window and type-check PASS from the bytes alone, and the STOP names approval, endpoint and g0-date (three pending).
if [ $DATED = 0 ]; then
  RDSD_RE='^PENDING sitting-date: SITTING_DATE is PENDING'; RDWIN_RE='^PENDING window: '
  RD5='5 input(s) pending (sitting-date window approval endpoint g0-date)'; RDPK='6 input(s) pending (packet sitting-date window approval endpoint g0-date)'; RDNM='6 input(s) pending (sitting-date window approval endpoint g0-date next-morning)'
else
  RDSD_RE="^READY sitting-date PASS $SL in P1, P2, P3, r1-rawhead.sh and r1-m119-migrate.sh"; RDWIN_RE="^READY window PASS cutoff $CU, restart by $RB (Australia/Melbourne)"
  RD5='3 input(s) pending (approval endpoint g0-date)'; RDPK='4 input(s) pending (packet approval endpoint g0-date)'; RDNM='4 input(s) pending (approval endpoint g0-date next-morning)'
fi
rd_shipped() { rdy "$S/r1-ready.sh" "$CKS" "$SREVS" "$MANS" qualified-endpoint; [ "$RDRC" = 1 ] && grep -q "^READY packet PASS staged scripts verify; manifest $MANS = SHA256SUMS at SREV4 ${SREVS:0:12}" <<< "$RDO" \
  && grep -q '^READY next-morning PASS ' <<< "$RDO" && grep -q "$RDSD_RE" <<< "$RDO" && grep -q "$RDWIN_RE" <<< "$RDO" \
  && { [ $DATED = 0 ] || { ! grep -q '^PENDING sitting-date' <<< "$RDO" && ! grep -q '^PENDING window' <<< "$RDO"; }; } \
  && grep -qx "READY type-check PASS TC_EVIDENCE names CAND $CAND" <<< "$RDO" && grep -q '^PENDING approval: ' <<< "$RDO" && grep -q '^PENDING endpoint: ' <<< "$RDO" && grep -q '^PENDING g0-date: ' <<< "$RDO" \
  && grep -q '^READY refs PASS the migration delta CAND\.\.' <<< "$RDO" && grep -qF "READY RESULT STOP: $RD5" <<< "$RDO" && nonet; }
t "r1-ready.sh on the SHIPPED bytes (SREV4 = a fixture commit of exactly those bytes; $([ $DATED = 1 ] && echo "DATED $SL: sitting-date, window and type-check PASS, three PENDING inputs approval endpoint g0-date" || echo 'PENDING literals: five PENDING inputs')): packet and next-morning PASS, type-check PASS, READY RESULT STOP, exit 1; no network" rd_shipped
rd_args() { rdy "$S/r1-ready.sh" "$CKS" abc "$MANS" qualified-endpoint; [ "$RDRC" = 2 ] && grep -q 'STOP usage' <<< "$RDO"; }
t "r1-ready.sh with a malformed SREV4: exit 2" rd_args
rd_nocl() { rdy "$S/r1-ready.sh" "$CKS" "$SREVS" "$MANS" "$@"; [ "$RDRC" = 2 ] && grep -q 'the backup class has no default' <<< "$RDO" && ! grep -q '^READY' <<< "$RDO"; }
t "C8 r5: no backup class named: exit 2, nothing judged" rd_nocl
t "C8 r5: a class that does not exist: exit 2, nothing judged" rd_nocl any
rd_pk() { # SCRIPTDIR SREV MAN PATTERN: PENDING packet with PATTERN, six inputs pending, exit 1
  rdy "$1/r1-ready.sh" "$CKS" "$2" "$3" qualified-endpoint; [ "$RDRC" = 1 ] && grep -q -- "^PENDING packet: $4" <<< "$RDO" && ! grep -q '^READY packet PASS' <<< "$RDO" \
  && grep -qF "READY RESULT STOP: $RDPK" <<< "$RDO" && nonet; }
t "R2-001: an older re-pin's SREV4 and digest (as copied from a stale approval) with the new bytes staged: PENDING packet, STOP" rd_pk "$S" "$SREVO" "$OLDMAN" "the staged SHA256SUMS is $MANS, not the manifest digest argument $OLDMAN"
t "R2-001: the staged digest with an older re-pin's SREV4: PENDING packet (SREV4's manifest differs), STOP" rd_pk "$S" "$SREVO" "$MANS" "$SREVO:$PK/scripts/SHA256SUMS in $CKS is not the manifest $MANS"
t "R2-001: an SREV4 that is not in the clone: PENDING packet, STOP" rd_pk "$S" "$(printf 'b%.0s' $(seq 1 40))" "$MANS" "bbbbbbbb"
TP=$W/tampered; mkdir -p "$TP"; cp -a "$S"/. "$TP"/; echo '# tampered after staging' >> "$TP/r1-p2-ff.sh"
t "R2-001: a staged member altered after the section 0 block: PENDING packet (does not verify), STOP" rd_pk "$TP" "$SREVS" "$MANS" "the staged scripts in $TP do not verify against their SHA256SUMS"
mkdir -p "$RH/afldb-r9-accept"; printf 'sitting=2026-12-09\npreserved=x\nat=1\n' > "$RH/afldb-r9-accept/.r1-next-morning"
rd_nm() { rdy "$S/r1-ready.sh" "$CKS" "$SREVS" "$MANS" qualified-endpoint; [ "$RDRC" = 1 ] && grep -q '^PENDING next-morning: .*afldb-r9-accept/.r1-next-morning exists (2026-12-09): run that cycle.s row N step (6) close first' <<< "$RDO" \
  && grep -qF "READY RESULT STOP: $RDNM" <<< "$RDO"; }
t "R2-002: an unclosed next-morning marker from an earlier cycle under HOME: PENDING next-morning, STOP" rd_nm
rm -r -- "$RH/afldb-r9-accept"
SDX=$(TZ=Australia/Melbourne date +%F); NDX=$(date -u -d "$SDX + 1 day" +%F); FX=$W/readyfx; CKX=$W/ckfx
mkdir -p "$FX"; cp -a "$S"/. "$FX"/
for f in r1-p1-precheck.sh r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh r1-m119-migrate.sh; do sed -i "s|^SITTING_DATE='[^']*'.*\$|SITTING_DATE='$SDX'   # FIXTURE-NOT-APPROVED|" "$FX/$f"; done   # any shipped literal (PENDING or the date) -> today (the FIXTURE)
sed -i -e "s|^CUTOFF_LOCAL='[^']*'.*\$|CUTOFF_LOCAL='$SDX 11:30'   # FIXTURE-NOT-APPROVED|" -e "s|^RESTART_BY_LOCAL='[^']*'.*\$|RESTART_BY_LOCAL='$SDX 11:35'   # FIXTURE-NOT-APPROVED|" "$FX/r1-p4-gate-promote.sh"
fx_diff() { local f n=0; for f in r1-p1-precheck.sh r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh r1-m119-migrate.sh r1-p4-gate-promote.sh; do n=$((n + $(diff "$S/$f" "$FX/$f" | grep -c '^>'))); done
  [ "$n" = 7 ] && [ "$(diff -r "$S" "$FX" | grep '^>' | grep -vc 'FIXTURE-NOT-APPROVED')" = 0 ]; }
t "the fixture copy differs from the shipped scripts only by seven FIXTURE-NOT-APPROVED literal lines (five SITTING_DATE, CUTOFF_LOCAL, RESTART_BY_LOCAL)" fx_diff
ckbase "$CKX"; mkdir -p "$CKX/$PK/scripts" "$CKX/$R9X/offhost" "$CKX/$R7X/verify/bundle"
echo 'FIXTURE-NOT-APPROVED qualified endpoint' > "$CKX/$R9X/offhost/QUALIFIED-ENDPOINT"
echo 'FIXTURE-NOT-APPROVED verify packet manifest (any content: the fixture statement names its sha256)' > "$CKX/$R7X/verify/SHA256SUMS"
mkdir -p "$CKX/$R8X"; PVF=$(sha256sum < "$CKX/$R7X/verify/SHA256SUMS" | cut -c1-64)   # review A1-002: the reviewed pin, as OWNER-PROCEDURE carries it (twice)
printf '%s\n' '# FIXTURE-NOT-APPROVED owner procedure (D4 rehearsal)' 'ws-gate-g0:' "P_VERIFY=$PVF" 'ws-accept:' "P_VERIFY=$PVF" > "$CKX/$R8X/OWNER-PROCEDURE.md"
printf '%s\n' '#!/usr/bin/env bash' 'DAY=${1:-}; [[ $DAY =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}$ ]] || { echo "STOP usage"; exit 2; }' > "$CKX/$R7X/verify/bundle/g0-core.sh"
printf '%s\n' '#!/usr/bin/env bash' '  g0)' '    [ $# = 1 ] && [[ $1 =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}$ ]] || usage; D=$1' > "$CKX/$R7X/verify/afldb-verify-call.sh"
# Astra r1 MED 3 (whole-file form): the fixture approval is the CANONICAL completed statement: the staged RUNBOOK's own section 6
# template block (```text ... ```, four lines) with its eight placeholders filled and NOTHING else in the file (RUNBOOK section 6 prints
# no heading). Every field defaults to its packet input; a test overrides one through A_* in the environment of the call (A_ST=11:30
# apprv). No owner statement exists: this is DEV FIXTURE text in the private clone $W/ckfx. Row 0 refuses any text around the statement,
# so the fixture label is NOT in the file body; it is in every fixture commit message ('FIXTURE approval ...'), the clone's path and the
# fixture scripts' FIXTURE-NOT-APPROVED literals. The old banner and heading are kept below as NEGATIVE tests.
TPL=$(tr -d '\r' < "$SUCC/RUNBOOK.md" | awk '/^## 6\. /{s=1} s && /^```text$/{f=1; next} f && /^```$/{exit} f')
tpl_shape() { local p; [ "$(grep -c . <<< "$TPL")" = 4 ] && [ "$(head -n 1 <<< "$TPL" | cut -c1-30)" = 'I approve the attended release' ] && grep -qF "CAND $CAND on <date>" <<< "$TPL" \
  && for p in '<date>' '<start>' '<end>' '<CUTOFF_LOCAL>' '<RESTART_BY_LOCAL>' 'SREV4 <40-hex>' 'with manifest <64-hex>' '<P_VERIFY>'; do [ "$(grep -oF -- "$p" <<< "$TPL" | wc -l)" = 1 ] || return 1; done \
  && [ "$(tail -n 1 <<< "$TPL")" = 'Production release only; R6, the reboot and the 383/384 data steps are not approved.' ] && grep -qF 'inside an access hold, including migration 119_draftguru_gate_app_read.sql.' <<< "$TPL" && [ "$(grep -o '<[^>]*>' <<< "$TPL" | wc -l)" = 8 ] \
  && ! LC_ALL=C grep -q '[^ -~]' <<< "$TPL" && ! grep -q '`' <<< "$TPL"; }
t "the staged RUNBOOK section 6 template block: four lines of plain ASCII with no backtick, from 'I approve the attended release' to 'Production release only; R6, the reboot and the 383/384 data steps are not approved.', naming CAND and migration 119, each of its eight placeholders once and no other <...>" tpl_shape
pvof() { git -C "$CKX" cat-file blob "HEAD:$R7X/verify/SHA256SUMS" | sha256sum | cut -c1-64; }   # the verify packet r1-ready.sh derives: sha256 of the raw blob at CK HEAD
stmt() { local cand="${A_CAND:-$CAND}" sd="${A_SD:-$SDX}" st="${A_ST:-10:30}" en="${A_EN:-12:30}" cu="${A_CU:-$SDX 11:30}" rb="${A_RB:-$SDX 11:35}" srev="${A_SREV:-$SREVX}" man="${A_MAN:-$MANX}" pv="${A_PV:-$(pvof)}"
  printf '%s\n' "$TPL" | sed -e "s|CAND $CAND on|CAND $cand on|" -e "s|<date>|$sd|" -e "s|<start>|$st|" -e "s|<end>|$en|" -e "s|<CUTOFF_LOCAL>|$cu|" -e "s|<RESTART_BY_LOCAL>|$rb|" \
    -e "s|SREV4 <40-hex>|SREV4 $srev|" -e "s|<64-hex>|$man|" -e "s|<P_VERIFY>|$pv|"; }   # the RUNBOOK template, filled: the canonical form
apraw() { cat > "$CKX/$PK/APPROVAL-$SDX.md"; ckg "$CKX" "FIXTURE approval ${1:-}"; }   # BODY on stdin is the WHOLE file, committed at CKX HEAD
apprv() { stmt | apraw; }
fxsync() { # the fixture's own manifest regenerated, its bytes committed to CKX (SREVX), and an approval naming them
  local f; for f in $(awk '{print $2}' "$FX/SHA256SUMS"); do printf '%s  %s\n' "$(sha256sum < "$FX/$f" | cut -c1-64)" "$f"; done > "$W/fx.sums" && mv "$W/fx.sums" "$FX/SHA256SUMS" \
  && cp -a "$FX"/. "$CKX/$PK/scripts"/ && ckg "$CKX" 'FIXTURE scripts' && SREVX=$(git -C "$CKX" rev-parse HEAD) && MANX=$(sha256sum < "$FX/SHA256SUMS" | cut -c1-64) && apprv; }
fxsync; PVX=$(pvof)
rd_fx() { rdy "$FX/r1-ready.sh" "$CKX" "$SREVX" "$MANX" ${RDCL-qualified-endpoint}; [ "$RDRC" = "$1" ] && grep -q -- "$2" <<< "$RDO" && nonet; }
rd_fx_pass() { rd_fx 0 '^READY RESULT PASS' && [ "$(grep -c '^READY [a-z0-9-]* PASS ' <<< "$RDO")" = 9 ] && grep -q '^READY refs PASS the migration delta CAND\.\.' <<< "$RDO" \
  && grep -q "^READY approval PASS $PK/APPROVAL-$SDX.md is exactly one complete statement and nothing else: CAND, $SDX 10:30-12:30, cutoff $SDX 11:30, restart by $SDX 11:35, SREV4 ${SREVX:0:12}, manifest ${MANX:0:12}, verify packet ${PVX:0:12} " <<< "$RDO" \
  && grep -q '^READY endpoint PASS pin present: ' <<< "$RDO"; }
canon_file() { # the committed approval is byte-for-byte the RUNBOOK template with only its eight placeholders filled: no other line or text
  local f; f=$(git -C "$CKX" show "HEAD:$PK/APPROVAL-$SDX.md"); [ "$f" = "$(stmt)" ] && [ "$(grep -c . <<< "$f")" = 4 ] && ! grep -q '[<>`#"]' <<< "$f" \
    && [ "$(diff <(printf '%s\n' "$TPL") <(printf '%s\n' "$f") | grep -c '^>')" = 3 ] && [ "$(tail -n 1 <<< "$f")" = "$(tail -n 1 <<< "$TPL")" ]; }   # lines 1-3 carry the placeholders
t "the canonical completed DEV statement: APPROVAL-$SDX.md at CKX HEAD is exactly the staged RUNBOOK section 6 template block with its placeholders filled (four lines, no heading, quotation mark, backtick or placeholder)" canon_file
t "fixture with every input filled (own manifest and SREV4, sitting date today, window 11:30/11:35, the CANONICAL section 6 statement 10:30-12:30 naming the verify packet's sha256 as the whole file, endpoint pin, G0 accepting the sitting date and the next morning, no marker): READY RESULT PASS, exit 0, nine READY ... PASS lines (C8: refs is the ninth), 'READY approval PASS ... is exactly one complete statement and nothing else', 'READY endpoint PASS pin present:'" rd_fx_pass
rd_cl() { RDCL=owner-held-copy rdy "$FX/r1-ready.sh" "$CKX" "$SREVX" "$MANX" owner-held-copy; [ "$RDRC" = 1 ] && grep -q '^PENDING endpoint: class owner-held-copy was asked for, but a qualified endpoint is committed' <<< "$RDO" && grep -qF 'READY RESULT STOP: 1 input(s) pending (endpoint)' <<< "$RDO" && nonet; }
t "C8 r5: the same fixture asked for class owner-held-copy: PENDING endpoint alone (a committed endpoint ends that class), STOP" rd_cl
sed -i "s|^RESTART_BY_LOCAL='$SDX 11:35'|RESTART_BY_LOCAL='$SDX 12:01'|" "$FX/r1-p4-gate-promote.sh"; fxsync
t "fixture with the restart deadline 31 minutes after the cutoff: PENDING window, STOP" rd_fx 1 '^PENDING window: '
sed -i "s|^RESTART_BY_LOCAL='$SDX 12:01'|RESTART_BY_LOCAL='$SDX 11:35'|" "$FX/r1-p4-gate-promote.sh"
sed -i "s|^SITTING_DATE='$SDX'|SITTING_DATE='$NDX'|" "$FX/r1-rawhead.sh"; fxsync
t "fixture with r1-rawhead.sh's SITTING_DATE different from the other three: PENDING sitting-date, STOP" rd_fx 1 '^PENDING sitting-date: the SITTING_DATE literals are not one real'
sed -i "s|^SITTING_DATE='$NDX'|SITTING_DATE='$SDX'|" "$FX/r1-rawhead.sh"
sed -i "s|^TC_EVIDENCE='[^']*'|TC_EVIDENCE='PENDING'|" "$FX/r1-p3-build.sh"; fxsync
t "fixture with TC_EVIDENCE PENDING: PENDING type-check, STOP" rd_fx 1 '^PENDING type-check: '
cp "$S/r1-p3-build.sh" "$FX/r1-p3-build.sh"; sed -i "s|^SITTING_DATE='[^']*'.*\$|SITTING_DATE='$SDX'   # FIXTURE-NOT-APPROVED|" "$FX/r1-p3-build.sh"; fxsync
t "fixture restored: READY RESULT PASS again" rd_fx_pass
# C8 row 0 input 8, both refusals through the real r1-ready.sh (c1226): every other input passes, so refs alone is pending.
rd_refs() { rdy "$FX/r1-ready.sh" "$CKX" "$SREVX" "$MANX" ${RDCL-qualified-endpoint}; [ "$RDRC" = 1 ] && grep -qF -- "$1" <<< "$RDO" && grep -q '^READY RESULT STOP: 1 input(s) pending (refs): do not run row 1' <<< "$RDO" && nonet; }
echo '-- FIXTURE' > "$CKX/src/db/migrations/121_fixture.sql"; fxsync
t "C8: a migration 121 on main (CK HEAD): PENDING refs, STOP" rd_refs 'is not exactly the one excluded migration'
rm "$CKX/src/db/migrations/121_fixture.sql"; echo '-- FIXTURE other bytes' >> "$CKX/src/db/migrations/120_data_issue_adjudications.sql"; ckg "$CKX" 'FIXTURE colliding branch'
git -C "$CKX" update-ref refs/remotes/origin/fixture-collides HEAD; git -C "$CKX" checkout -q "$BASE" -- src/db/migrations; fxsync
t "C8: another branch on origin with different bytes under the name of migration 120: PENDING refs, STOP" rd_refs 'duplicate-name 120_data_issue_adjudications.sql has different contents'
git -C "$CKX" update-ref -d refs/remotes/origin/fixture-collides
t "C8: that branch gone: READY RESULT PASS again" rd_fx_pass
# Astra r1 MED 3: the approval row. Every negative leaves every OTHER input passing, so exactly one input (approval) is pending.
rd_ap() { # FRAGMENT: exit 1; READY RESULT STOP names approval alone; its one PENDING line carries FRAGMENT; no READY approval PASS; no network
  local ln; rdy "$FX/r1-ready.sh" "$CKX" "$SREVX" "$MANX" ${RDCL-qualified-endpoint}; ln=$(grep '^PENDING approval: ' <<< "$RDO")
  [ "$RDRC" = 1 ] && [ "$(grep -c . <<< "$ln")" = 1 ] && grep -qF -- "$1" <<< "$ln" && grep -q '^READY RESULT STOP: 1 input(s) pending (approval): do not run row 1' <<< "$RDO" \
    && ! grep -q '^READY approval PASS' <<< "$RDO" && nonet; }
# NEGATIVE CONTROL (owner requirement): a PARTIALLY filled template. CAND, SREV4, manifest, cutoff and restart are filled; the date, both
# times and the verify packet are still placeholders; the text still contains "Production release only".
partx() { printf 'I approve the attended release of CAND `%s` on `<YYYY-MM-DD>` between `<HH:MM>` and `<HH:MM>` Australia/Melbourne,\nwith promotion cutoff `%s` and restart deadline `%s`, using the successor scripts\nat `SREV4 %s` with manifest `%s`, G0 by my\nowner path with the reviewed verify packet `<64hex>`, inside an access hold, including migration 119_draftguru_gate_app_read.sql.\nProduction release only; R6, the reboot and the 383/384 data steps are not approved.\n' "$CAND" "$SDX 11:30" "$SDX 11:35" "$SREVX" "$MANX"; }
partx | apraw 'partially filled template'
# The OLD six-substring approval test (the pre-Astra-r1 r1-ready.sh input 4), kept INLINE as a labelled specimen, never as the gate:
old_six() { local A w CU RB; A=$(git -C "$CKX" show "HEAD:$PK/APPROVAL-$SDX.md"); CU="$SDX 11:30"; RB="$SDX 11:35"; [ -z "${1:-}" ] || A=${A//$1/}
  for w in "$CAND" "$SREVX" "$MANX" "$CU" "$RB" "Production release only"; do grep -qF -- "$w" <<< "$A" || return 1; done; }   # OLD TEST (specimen)
t "NEGATIVE CONTROL part 1: the OLD six-substring approval test (inline specimen) PASSES the partially filled template (CAND, SREV4, manifest, cutoff, restart, 'Production release only' all present; date, times and verify packet left as placeholders)" old_six
tn "  ... the OLD specimen is not vacuous: it refuses the same text once the manifest digest is removed" old_six "$MANX"
t "NEGATIVE CONTROL part 2: r1-ready.sh STOPs on that partially filled template: exit 1, READY RESULT STOP naming approval alone (before row 1), a 'PENDING approval: ... placeholder' line, no network" rd_ap "still holds a <...> placeholder or PENDING (an unfilled template is not an approval)"
A_SD=$NDX apprv;           t "approval statement naming the NEXT day $NDX as its date: PENDING approval date($NDX, not the sitting date $SDX), STOP" rd_ap "date($NDX, not the sitting date $SDX)"
A_ST=11:30 apprv;          t "approval whose start (11:30) is not BEFORE the cutoff time 11:30: PENDING approval start(...), STOP" rd_ap "start(11:30, not before the cutoff 11:30)"
A_ST=11:45 apprv;          t "approval whose start (11:45) is AFTER the cutoff time: PENDING approval start(...), STOP" rd_ap "start(11:45, not before the cutoff 11:30)"
A_EN=11:34 apprv;          t "approval whose end (11:34) is before the restart deadline 11:35: PENDING approval end(...), STOP" rd_ap "end(11:34, before the restart deadline 11:35)"
A_ST=13:00 A_EN=12:30 apprv; t "approval whose start (13:00) is after its end (12:30): PENDING approval start/end(...), STOP" rd_ap "start/end(13:00-12:30: not real times with start before end)"
A_EN=24:61 apprv;          t "approval whose end (24:61) is not a real time: PENDING approval start/end(...), STOP" rd_ap "start/end(10:30-24:61: not real times with start before end)"
A_CU="$SDX 11:45" apprv;   t "approval whose cutoff (11:45) is not CUTOFF_LOCAL: PENDING approval cutoff(...), STOP" rd_ap "cutoff($SDX 11:45, not CUTOFF_LOCAL $SDX 11:30)"
A_RB="$SDX 11:36" apprv;   t "approval whose restart deadline (11:36) is not RESTART_BY_LOCAL: PENDING approval restart-deadline(...), STOP" rd_ap "restart-deadline($SDX 11:36, not RESTART_BY_LOCAL $SDX 11:35)"
A_CAND=$SUPC apprv;        t "approval naming the superseded CAND 18a018d6: PENDING approval CAND(...), STOP" rd_ap "CAND(${SUPC:0:12})"
A_CAND=$PCAND apprv;       t "approval naming the superseded CAND a21eeb05 (CAND5 re-pin): PENDING approval CAND(...), STOP" rd_ap "CAND(${PCAND:0:12})"
A_CAND=$CAND5 apprv;       t "approval naming the superseded CAND5 24a21815 (CAND-M re-pin): PENDING approval CAND(...), STOP" rd_ap "CAND(${CAND5:0:12})"
A_SREV=$BASE apprv;        t "approval naming another SREV4 (PREP = <T>): PENDING approval SREV4(...), STOP" rd_ap "SREV4(${BASE:0:12}, not ${SREVX:0:12})"
A_MAN=$OLDMAN apprv;       t "approval naming an older re-pin's manifest digest (the old 'does not name the manifest digest' case): PENDING approval manifest(...), STOP" rd_ap "manifest(${OLDMAN:0:12}, not ${MANX:0:12})"
A_PV=$MANX apprv;          t "approval naming another sha256 as the verify packet: PENDING approval verify-packet(...), STOP" rd_ap "verify-packet(${MANX:0:12}, not ${PVX:0:12} = "
# Whole-file form (parser round on 576b0ba2): the entire normalised file must BE the statement. The surrounding-prose word list is gone,
# so every case below that puts ANY text around a correct statement STOPs on the one whole-file refusal, whatever the text says.
NW='is not exactly one RUNBOOK section 6 statement and nothing else'
{ stmt; echo 'Decision: declined.'; } | apraw 'canonical statement then a decline'
t "the canonical completed statement followed by 'Decision: declined.' (no word of the old surrounding-prose list): PENDING approval '$NW', STOP before row 1" rd_ap "$NW ('I approve the attended release' 1 times, 'Production release only' 1 times in the normalised file)"
{ echo 'Prepared at home after reading the packet.'; stmt; } | apraw 'unrelated prose then the canonical statement'
t "unrelated prose ('Prepared at home after reading the packet.', no word of the old list) before the canonical completed statement: PENDING approval '$NW', STOP before row 1" rd_ap "$NW ('I approve the attended release' 1 times, 'Production release only' 1 times in the normalised file)"
{ echo '# Owner statement'; stmt; } | apraw 'heading'
t "the canonical statement under a '# Owner statement' heading (RUNBOOK section 6 prints no heading, so none is permitted): PENDING approval '$NW', STOP" rd_ap "$NW"
{ printf '\n\n'; stmt | sed 's/^/  /'; printf ' \t\n\n'; } | apraw 'surrounding whitespace'
t "the canonical statement indented, with blank lines and trailing blanks and a tab around it (surrounding whitespace only): READY RESULT PASS, exit 0" rd_fx_pass
stmt | tr '\n' ' ' | apraw 'one line'
t "the canonical statement as one line with no final newline: READY RESULT PASS, exit 0" rd_fx_pass
stmt | sed 's/$/\r/' | apraw 'CRLF line ends'
crlf_in() { [ "$(git -C "$CKX" cat-file blob "HEAD:$PK/APPROVAL-$SDX.md" | tr -cd '\r' | wc -c)" = 4 ]; }
t "  ... the committed blob really holds four CR bytes (CRLF line ends)" crlf_in
t "the canonical statement with CRLF line ends: READY RESULT PASS, exit 0" rd_fx_pass
# Review of e284bb78 (LOW-1..LOW-4, INFO-5): only whitespace is free. Backticks, NUL and non-ASCII bytes, a symlink and an inherited
# nocasematch are refused.
NB='byte(s) other than printable ASCII, tab, CR and LF'
{ echo '```'; stmt; echo '```'; } | apraw 'backtick fence'
t "the canonical statement inside a bare backtick fence: PENDING approval '$NW', STOP" rd_ap "$NW"
stmt | sed "s|CAND $CAND on|CAND \`$CAND\` on|" | apraw 'backticks round a field'
t "the canonical statement with backticks round CAND (the old printed form; backticks are no longer removed): PENDING approval '$NW', STOP" rd_ap "$NW"
{ stmt; printf '\0\0\0'; } | apraw 'NUL bytes after'
nul_in() { [ "$(git -C "$CKX" cat-file blob "HEAD:$PK/APPROVAL-$SDX.md" | tr -cd '\0' | wc -c)" = 3 ]; }
t "  ... the committed blob really holds three NUL bytes" nul_in
t "the canonical statement followed by three NUL bytes: PENDING approval '3 $NB', STOP" rd_ap "holds 3 $NB"
{ printf '\357\273\277'; stmt; } | apraw 'UTF-8 byte-order mark'
t "the canonical statement saved with a UTF-8 byte-order mark: PENDING approval '3 $NB' (its own message), STOP" rd_ap "holds 3 $NB"
{ stmt | sed '$d'; printf 'Production release only;\302\240R6, the reboot and the 383/384 data steps are not approved.\n'; } | apraw 'non-breaking space'
t "the canonical statement with one non-breaking space: PENDING approval '2 $NB', STOP" rd_ap "holds 2 $NB"
sl_commit() { local b; b=$(stmt | tr '\n' ' ' | git -C "$CKX" hash-object -w --stdin) && git -C "$CKX" rm -q --cached "$PK/APPROVAL-$SDX.md" && rm -f "$CKX/$PK/APPROVAL-$SDX.md" \
  && git -C "$CKX" update-index --add --cacheinfo "120000,$b,$PK/APPROVAL-$SDX.md" && git -C "$CKX" -c user.name=d4-rehearsal -c user.email=d4-rehearsal@invalid commit -q -m 'FIXTURE approval as a symlink blob'; }
apprv; sl_commit
sl_mode() { git -C "$CKX" ls-tree --full-tree HEAD -- "$PK/APPROVAL-$SDX.md" | grep -q '^120000 blob '; }
t "  ... the approval at CKX HEAD is a symlink (mode 120000) whose target text is the canonical statement" sl_mode
t "the approval committed as a symlink whose target is the statement: PENDING approval 'is not a regular file', STOP" rd_ap "at CK HEAD is not a regular file (120000 blob"
git -C "$CKX" reset -q --hard HEAD~1
nocase_live() { env BASHOPTS=nocasematch bash -c '[[ A == a ]]'; }
t "  ... BASHOPTS=nocasematch in a caller's environment does switch bash to case-insensitive matching on this host" nocase_live
stmt | sed 's/^I approve the/i APPROVE the/' | apraw 'wrong case'
nocase_rd() { RDENV=BASHOPTS=nocasematch rd_ap "$1"; }
t "'i APPROVE the attended release ...' with BASHOPTS=nocasematch exported by the caller: PENDING approval '$NW', STOP (nocasematch is unset by r1-ready.sh)" nocase_rd "$NW"
apprv
RDENV=BASHOPTS=nocasematch; t "the canonical statement with BASHOPTS=nocasematch in the caller's environment: READY RESULT PASS, exit 0" rd_fx_pass; RDENV=
{ stmt; stmt; } | apraw 'two statements'
t "approval holding TWO complete statements: PENDING approval '$NW' (2 times), STOP" rd_ap "$NW ('I approve the attended release' 2 times, 'Production release only' 2 times in the normalised file)"
printf 'Production release only. CAND %s, SREV4 %s, manifest %s, cutoff %s, restart by %s.\n' "$CAND" "$SREVX" "$MANX" "$SDX 11:30" "$SDX 11:35" | apraw 'old scattered style'
t "approval in the OLD scattered style (fields as a list, no 'I approve the attended release'): PENDING approval '$NW', STOP" rd_ap "$NW ('I approve the attended release' 0 times, 'Production release only' 1 times in the normalised file)"
{ echo 'I approve the attended release.'; echo "CAND $CAND"; echo "date $SDX"; echo "between 10:30 and 12:30"; echo "cutoff $SDX 11:30"; echo "restart deadline $SDX 11:35"; echo "SREV4 $SREVX"; echo "manifest $MANX"; echo "verify packet $PVX"; echo 'Production release only; R6 and the reboot are not approved.'; } | apraw 'one field per line'
t "approval with every field on its own line: PENDING approval '$NW', STOP" rd_ap "$NW"
{ stmt; echo 'Correction: the cutoff is 11:45.'; } | apraw 'conflicting sentence after'
t "approval plus a conflicting sentence AFTER it ('Correction: the cutoff is 11:45.'): PENDING approval '$NW', STOP" rd_ap "$NW"
{ echo 'Earlier draft: the restart deadline is 11:50.'; stmt; } | apraw 'conflicting sentence before'
t "approval preceded by a conflicting sentence ('Earlier draft: the restart deadline is 11:50.'): PENDING approval '$NW', STOP" rd_ap "$NW"
{ stmt; echo '# PENDING owner sign-off'; } | apraw 'PENDING in the file'
t "approval file with PENDING anywhere in it (the statement itself is right): PENDING approval '<...> placeholder or PENDING', STOP" rd_ap "still holds a <...> placeholder or PENDING"
stmt | sed 's/inside an access hold/inside the access hold/' | apraw 'reworded: access hold'
t "approval with a reworded sentence ('inside the access hold'): PENDING approval '$NW', STOP" rd_ap "$NW"
stmt | sed 's/G0 by my/G0 by the/' | apraw 'reworded: owner path'
t "approval with a reworded sentence ('G0 by the owner path'): PENDING approval '$NW', STOP" rd_ap "$NW"
stmt | sed '$d' | apraw 'partial: last line missing'
t "approval missing its last line ('Production release only; R6, the reboot and the 383/384 data steps are not approved.'): PENDING approval '$NW', STOP" rd_ap "$NW"
stmt | sed -e 's/, including migration 119_draftguru_gate_app_read[.]sql[.]$/./' -e 's/^Production release only; R6, the reboot and the 383\/384 data steps are not approved[.]$/Production release only; R6 and the reboot are not approved./' | apraw 'the a21eeb05-era sentence'
old_era() { git -C "$CKX" show "HEAD:$PK/APPROVAL-$SDX.md" | grep -q 'inside an access hold[.]$' && ! git -C "$CKX" show "HEAD:$PK/APPROVAL-$SDX.md" | grep -q 'migration 119'; }
t "  ... (fixture check) the committed approval is the a21eeb05-era sentence: no migration clause, the old last line" old_era
t "CAND5: the a21eeb05-era sentence (no 'including migration 119_draftguru_gate_app_read.sql', the old last line) with every field right: PENDING approval '$NW', STOP" rd_ap "$NW"
{ printf '"'; stmt | sed '$s/$/"/'; } | apraw 'in quotation marks'
t "the canonical statement wrapped in quotation marks (the old RUNBOOK printed form): PENDING approval '$NW', STOP" rd_ap "$NW"
# The review A1-001/A1-007 cases (negating, qualifying or widening text around a correct statement) STOP on the same whole-file refusal
{ echo '# DRAFT - NOT APPROVED'; stmt; } | apraw 'draft banner'
t "approval under a 'DRAFT - NOT APPROVED' banner: PENDING approval '$NW', STOP" rd_ap "$NW"
{ echo '# FIXTURE-NOT-APPROVED (D4 rehearsal; no owner statement exists)'; stmt; } | apraw 'old fixture banner'
t "approval under the run-24 fixture banner ('FIXTURE-NOT-APPROVED ... no owner statement exists'): PENDING approval '$NW', STOP" rd_ap "$NW"
{ stmt; echo 'R6 and the reboot may follow.'; } | apraw 'widening sentence after'
t "approval plus a widening sentence ('R6 and the reboot may follow.'): PENDING approval '$NW', STOP" rd_ap "$NW"
{ stmt; echo 'Only if Astra passes the packet.'; } | apraw 'conditional sentence after'
t "approval plus a condition ('Only if Astra passes the packet.'): PENDING approval '$NW', STOP" rd_ap "$NW"
{ echo "# Owner statement (I don't approve this yet)"; stmt; } | apraw 'contraction'
t "approval under a heading with a negating contraction (don't): PENDING approval '$NW', STOP" rd_ap "$NW"
# Review A1-002: the verify packet must also be the reviewed pin P_VERIFY in review-fixes-r8 OWNER-PROCEDURE.md at CK HEAD
apprv; cp "$CKX/$R8X/OWNER-PROCEDURE.md" "$W/op.keep"
sed -i "0,/^P_VERIFY=/s/^P_VERIFY=.*/P_VERIFY=$MANX/" "$CKX/$R8X/OWNER-PROCEDURE.md"; ckg "$CKX" 'FIXTURE two P_VERIFY values'
t "OWNER-PROCEDURE holding two different P_VERIFY values: PENDING approval 'the reviewed verify-packet pin ... is absent, not one value', STOP" rd_ap "the reviewed verify-packet pin (P_VERIFY= in $R8X/OWNER-PROCEDURE.md at CK HEAD: "
git -C "$CKX" reset -q --hard HEAD~1
sed -i "s/^P_VERIFY=.*/P_VERIFY=$MANX/" "$CKX/$R8X/OWNER-PROCEDURE.md"; ckg "$CKX" 'FIXTURE P_VERIFY not the verify packet'
t "OWNER-PROCEDURE's one P_VERIFY is not the sha256 of the verify packet at CK HEAD (the approval names the packet's sha256): PENDING approval 'the reviewed verify-packet pin', STOP" rd_ap "P_VERIFY=$MANX) is absent, not one value, or not ${PVX:0:12}"
git -C "$CKX" reset -q --hard HEAD~1
git -C "$CKX" rm -q "$R8X/OWNER-PROCEDURE.md"; ckg "$CKX" 'FIXTURE no owner procedure'
t "no OWNER-PROCEDURE.md at CK HEAD: PENDING approval 'the reviewed verify-packet pin (... CK HEAD: ) is absent', STOP" rd_ap "OWNER-PROCEDURE.md at CK HEAD: ) is absent, not one value"
git -C "$CKX" reset -q --hard HEAD~1
op_same() { cmp -s "$CKX/$R8X/OWNER-PROCEDURE.md" "$W/op.keep"; }
t "  ... OWNER-PROCEDURE restored byte-identical after the three pin negatives" op_same
git -C "$CKX" rm -q "$R7X/verify/SHA256SUMS"; ckg "$CKX" 'FIXTURE no verify packet'
t "the verify packet absent at CK HEAD: PENDING approval '$R7X/verify/SHA256SUMS is absent at CK HEAD', STOP" rd_ap "$R7X/verify/SHA256SUMS is absent at CK HEAD: the approval's verify packet cannot be checked"
git -C "$CKX" reset -q --hard HEAD~1
git -C "$CKX" rm -q "$PK/APPROVAL-$SDX.md"; ckg "$CKX" 'FIXTURE no approval'
t "no APPROVAL file at CK HEAD: PENDING approval 'is not committed at CK HEAD', STOP" rd_ap "APPROVAL-$SDX.md is not committed at CK HEAD"
git -C "$CKX" reset -q --hard HEAD~1
apprv
t "the approval restored: READY RESULT PASS again (none of the negatives left poison behind)" rd_fx_pass
apprv; sed -i "s|\^20\[0-9\]{2}-\[0-9\]{2}-\[0-9\]{2}\\$|^$SDX\$|" "$CKX/$R7X/verify/bundle/g0-core.sh"; ckg "$CKX" 'g0 accepts the sitting date only'
t "fixture whose G0 core accepts the sitting date but not the next morning: PENDING g0-date, STOP" rd_fx 1 '^PENDING g0-date: the reviewed G0 core'
git -C "$CKX" rm -q "$R9X/offhost/QUALIFIED-ENDPOINT"; ckg "$CKX" 'no endpoint'
t "fixture without QUALIFIED-ENDPOINT at CK HEAD: PENDING endpoint" rd_fx 1 '^PENDING endpoint: '
t "no r1-ready.sh run called curl (the shim log is empty)" nonet

echo "-- K. (not run) R6 amendment gates"
echo "NOTE section K of the 17822b29 rehearsal (the R6 amendment gates) is not run here: R6 is NO-GO and is not amended for 24a21815 (its a2-core.sh still asserts ledger 118), and r1-g0-dump.sh (the G0 pick tests) is not in this packet."
DONE=1
exit 0
