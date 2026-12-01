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
# Usage: bash rehearse-d4.sh <STAGE> <bundle> <node_modules dir whose package-lock.json sha256 = 18a018d6's>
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
set -uo pipefail; export LC_ALL=C
STAGE=${1:?STAGE}; BUNDLE=${2:?bundle}; NM=${3:?node_modules}
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED: rehearsal never runs on production"; exit 2; }
{ [ "$(id -un)" = arm ] && [ "$(id -u)" != 0 ]; } || { echo "REFUSED: the rehearsal runs as the non-root user arm (its host-gate evidence needs a non-root caller)"; exit 2; }
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH; NODE=/home/arm/.nvm/versions/node/v22.23.2/bin/node
SUCC=$STAGE/docs/v2/evidence/release-18a018d6-successor-20261201; S=$SUCC/scripts
H=$STAGE/docs/v2/evidence/release-17822b29-20261124/rehearsal   # stub-server.cjs and make-release.mjs (unchanged helper bytes)
BASE=dbbfc524f1c6436d58d902229042a0b72a977972; CAND=18a018d6c0862f4bf4c24e3f352ece3607bfff65; OLD=17822b29e6de2b6248cd7ada4221800fd81e0003
SERVE=7d92042fd11010eaa20966e2f49ae7a93e286568; TESTED=6953898083f184e9624996dc97b74884e5262250; PREVC=c8d4202a4cb3cf0ccdd1cad01e1227a1610c2d76
CAND_RELEASE_BLOB=7b192a9a362ffe0be467567d7e0b86bffc88f891; OLD_RELEASE_BLOB=a0c82aa2cd8b6aacb0a194cfeceb98e5ce7178ed
SERVE_ID=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; SERVE_B=XWruOm_9nLCSMY8nGPqYU; PREV_ID=c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC; PREV_B=aATnIlFOIQjq2z5oDdoHC
NEWB=R1D4rehearsal00000000a; NEW=18a018d6c086-$NEWB; DECOYB=R1D4decoy000000000a; DECOY=17822b29e6de-$DECOYB
SUP_OLD=d82f24c48e2bc310857826e8fecc2e5ad90381ec3267c0d1ddba5ae19a822865; SUP_NEW=4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17
LOCK_SHA=984b44221f8f72560c7b58f1f8642427cc6ece03d30623a7e2e45d1df23d8e86
HOLD=0123456789abcdef; INV=0123456789abcdef0123456789abcdef
UNIT=afldb-d4-reh; UD=$HOME/.config/systemd/user; PORT=3272; SC="systemctl --user"
SD=$(cd "$(dirname "$STAGE")" 2>/dev/null && pwd); UNIT_MINE=0; DONE=0; P=0; F=0; SK=0
W=$(mktemp -d /mnt/ssd/afldb-d4-rehearsal.XXXXXX) || { echo "STOP cannot make the workspace"; exit 1; }
ROOT=$W/afldb-releases; CHK=$W/chk
cleanup() {
  trap - EXIT; set +e
  if [ "$UNIT_MINE" = 1 ]; then systemctl --user stop "$UNIT" 2>/dev/null; rm -rf "$UD/$UNIT.service" "$UD/$UNIT.service.d"; systemctl --user daemon-reload; systemctl --user reset-failed "$UNIT" 2>/dev/null; fi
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
{ [ ! -e "$UD/$UNIT.service" ] && [ ! -e "$UD/$UNIT.service.d" ]; } || { echo "STOP $UD/$UNIT.service* already exists: another run, or a residue; inspect"; exit 1; }
{ [ -d "$S" ] && [ -f "$H/stub-server.cjs" ] && [ -f "$H/make-release.mjs" ] && [ -f "$BUNDLE" ]; } || { echo "STOP the staged packet, the stub helpers or the bundle are missing"; exit 1; }

echo "-- 0. the packet pin and the node_modules pin"
t "SHA256SUMS: every staged member verifies (sha256sum -c --strict)" bash -c "cd '$S' && sha256sum -c --strict SHA256SUMS"
echo "SHA256SUMS digest (the RUNBOOK section 0 pin): $(sha256sum < "$S/SHA256SUMS" | cut -c1-64), $(wc -l < "$S/SHA256SUMS") lines"
t "the staged scripts directory holds exactly the manifest and its eleven members (twelve entries)" bash -c "[ \"\$(find '$S' -mindepth 1 -maxdepth 1 | wc -l)\" = 12 ]"
[ "$F" = 0 ] || { echo "STOP the staged packet does not match its manifest: nothing else is tested"; exit 1; }
LOCKF=$(dirname "$NM")/package-lock.json; LK=$(sha256sum < "$LOCKF" 2>/dev/null | cut -c1-64)
echo "node_modules package-lock: ${LK:-unreadable} ($LOCKF)"
t "the node_modules package-lock sha256 is 18a018d6's $LOCK_SHA" bash -c "[ '$LK' = '$LOCK_SHA' ]"
[ "$F" = 0 ] || { echo "STOP node_modules does not match CAND's package-lock.json (or its lock file is not at $LOCKF)"; exit 1; }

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
tn "the guard helper is not vacuous (P5 with a malformed InvocationID stops for another reason)" guard "$S/r1-p5-accept.sh" "$NEW" notaninvocation "$HOLD"
tn "the guard helper is not vacuous (P4 without its HOLD_ID argument stops for another reason)"  guard "$S/r1-p4-gate-promote.sh" "$NEW"
t "the guard runs wrote nothing in /home/arm (no r1-* file, no tmux session r1-build)" bash -c "[ -z \"\$(ls -d /home/arm/r1-* 2>/dev/null)\" ] && ! tmux has-session -t r1-build 2>/dev/null"
t "S9 refuses a non-loopback S9_BASE" bash -c "S9_BASE=https://example.invalid bash '$S/r1-s9-public-smoke.sh' a b; [ \$? = 2 ]"
t "browser refuses rehearsal seams against production" bash -c "R1_HEADLESS=1 '$NODE' '$S/r1-browser.cjs' none; [ \$? = 2 ]"
fn() { local b; b=$(sed -n "/^$2() {/,/^}/p" "$1"); if [ "$(printf '%s\n' "$b" | wc -l)" -ge 3 ] && [ "$(printf '%s\n' "$b" | tail -n 1)" = "}" ]; then printf '%s\n' "$b" | sha256sum | cut -c1-64; else echo "EMPTY:$1"; fi; }
t "serving_identity identical in P1, P5 and rollback" bash -c "[ '$(fn "$S/r1-p1-precheck.sh" serving_identity)' = '$(fn "$S/r1-p5-accept.sh" serving_identity)' ] && [ '$(fn "$S/r1-p5-accept.sh" serving_identity)' = '$(fn "$S/r1-rollback.sh" serving_identity)' ]"
t "revalidate_ordinals identical in P5 and rollback" bash -c "[ '$(fn "$S/r1-p5-accept.sh" revalidate_ordinals)' = '$(fn "$S/r1-rollback.sh" revalidate_ordinals)' ]"
for g in afldb_root_file afldb_lease_check afldb_lease; do
  t "r12 lease function $g identical in P2, P3, P4 and P5" bash -c "[ '$(fn "$S/r1-p2-ff.sh" $g)' = '$(fn "$S/r1-p3-build.sh" $g)' ] && [ '$(fn "$S/r1-p3-build.sh" $g)' = '$(fn "$S/r1-p4-gate-promote.sh" $g)' ] && [ '$(fn "$S/r1-p4-gate-promote.sh" $g)' = '$(fn "$S/r1-p5-accept.sh" $g)' ]"
done
for f in r1-p1-precheck r1-p2-ff r1-p3b-build-check r1-p5-accept r1-rawhead r1-p6-observe r1-rollback; do R1_LIB_ONLY=1 . "$S/$f.sh"; done

echo "-- B. disposable Git: bare origin (main = BASE dbbfc524, the PREP tip) and a checkout on main at OLD 17822b29"
git clone -q --bare "$BUNDLE" "$W/origin.git" && git -C "$W/origin.git" symbolic-ref HEAD refs/heads/main
origin_main_is_base() { [ "$(git ls-remote "$W/origin.git" refs/heads/main | cut -f1)" = "$BASE" ]; }
origin_history() { local c; for c in $BASE $CAND $OLD $SERVE $TESTED $PREVC; do [ "$(git -C "$W/origin.git" cat-file -t "$c")" = commit ] || return 1; done
  git -C "$W/origin.git" merge-base --is-ancestor "$CAND" "$BASE" && git -C "$W/origin.git" merge-base --is-ancestor "$OLD" "$CAND" \
  && git -C "$W/origin.git" merge-base --is-ancestor "$TESTED" "$OLD" && git -C "$W/origin.git" merge-base --is-ancestor "$SERVE" "$OLD"; }
t "origin refs/heads/main = BASE dbbfc524 (the PREP tip; ls-remote)" origin_main_is_base
t "origin holds BASE, CAND, OLD, SERVE, TESTED and c8d4202a as commits; BASE descends from CAND, CAND from OLD, OLD from TESTED and SERVE" origin_history
git clone -q -b main "$W/origin.git" "$CHK" && git -C "$CHK" reset -q --hard "$OLD"
chk_start_state() { [ "$(git -C "$CHK" rev-parse --abbrev-ref HEAD) $(git -C "$CHK" rev-parse HEAD) $(git -C "$CHK" rev-parse origin/main)" = "main $OLD $BASE" ] && [ -z "$(git -C "$CHK" status --porcelain)" ]; }
t "checkout on main at OLD 17822b29, clean, origin/main = BASE dbbfc524" chk_start_state
t "c8d4202a4cb3 resolves to the full PREV revision" bash -c "[ \"\$(git -C '$CHK' rev-parse 'c8d4202a4cb3^{commit}')\" = $PREVC ]"
SEC1=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'); SEC2=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
umask 077; printf '%s\n' "PORT=$PORT" AFLDB_WORKERS=2 AFLDB_BETA_GATE=on AFLDB_BETA_EPOCH=1 "AFLDB_SESSION_SECRET=$SEC1" \
  "AFLDB_REVALIDATE_URL=http://127.0.0.1:$PORT/api/internal/revalidate-season" "AFLDB_REVALIDATE_SECRET=$SEC2" > "$CHK/.env"; umask 022
t ".env is ignored (porcelain still empty)" bash -c "[ -z \"\$(git -C '$CHK' status --porcelain)\" ]"
git clone -q "$W/origin.git" "$W/a2"   # a second throw-away clone for the textual HEAD-line tests of A2 (iv)

echo "-- A2. the exact gate lines, cut out of the scripts and evaluated (an empty extraction never passes)"
patexpr() { local pre='\[\[ \$' o; o=$(grep -oE "${pre}${2} =~ [^ ]+ ]]" "$1") || return 1; [ "$(printf '%s\n' "$o" | grep -c .)" = 1 ] && printf '%s\n' "$o"; }
patok() { local e; e=$(patexpr "$1" "$2") && [ -n "$e" ] || return 1; ( printf -v "$2" %s "$3"; eval "$e" ); }
patno() { local e; e=$(patexpr "$1" "$2") && [ -n "$e" ] || return 1; ! ( printf -v "$2" %s "$3"; eval "$e" ); }
for sc in r1-p3b-build-check r1-p4-gate-promote r1-p5-accept r1-p6-observe; do echo "  extracted $sc: $(patexpr "$S/$sc.sh" NEW_ID)"; done
echo "  extracted r1-rollback: $(patexpr "$S/r1-rollback.sh" FROM)"
for sc in r1-p3b-build-check r1-p4-gate-promote r1-p5-accept r1-p6-observe; do
  t "$sc NEW_ID pattern accepts 18a018d6c086-R1D4x"                patok "$S/$sc.sh" NEW_ID 18a018d6c086-R1D4x
  t "$sc NEW_ID pattern accepts the sandbox id $NEW"               patok "$S/$sc.sh" NEW_ID "$NEW"
  t "$sc NEW_ID pattern refuses the stale 17822b29e6de-R1D4x"      patno "$S/$sc.sh" NEW_ID 17822b29e6de-R1D4x
  t "$sc NEW_ID pattern refuses the decoy $DECOY"                  patno "$S/$sc.sh" NEW_ID "$DECOY"
  t "$sc NEW_ID pattern refuses the merge-commit prefix dbbfc524f1c6-R1D4x" patno "$S/$sc.sh" NEW_ID dbbfc524f1c6-R1D4x
  t "$sc NEW_ID pattern refuses the serving prefix 7d92042fd110-R1D4x"      patno "$S/$sc.sh" NEW_ID 7d92042fd110-R1D4x
  t "$sc NEW_ID pattern refuses an empty suffix 18a018d6c086-"              patno "$S/$sc.sh" NEW_ID 18a018d6c086-
  t "$sc NEW_ID pattern refuses a leading character X18a018d6c086-R1D4x"    patno "$S/$sc.sh" NEW_ID X18a018d6c086-R1D4x
done
for sc in r1-p3b-build-check r1-p4-gate-promote r1-p5-accept; do
  t "$sc NEW_ID pattern refuses the serving release $SERVE_ID (the rollback target is never a promotion)" patno "$S/$sc.sh" NEW_ID "$SERVE_ID"
done
t "r1-p6-observe NEW_ID pattern accepts exactly the serving release $SERVE_ID (the form after a rollback)" patok "$S/r1-p6-observe.sh" NEW_ID "$SERVE_ID"
t "r1-p6-observe NEW_ID pattern refuses ${SERVE_ID}x (anchored)"                                          patno "$S/r1-p6-observe.sh" NEW_ID "${SERVE_ID}x"
t "r1-rollback current pattern accepts releases/18a018d6c086-R1D4x"       patok "$S/r1-rollback.sh" FROM releases/18a018d6c086-R1D4x
t "r1-rollback current pattern refuses releases/17822b29e6de-R1D4x"       patno "$S/r1-rollback.sh" FROM releases/17822b29e6de-R1D4x
t "r1-rollback current pattern refuses releases/dbbfc524f1c6-R1D4x"       patno "$S/r1-rollback.sh" FROM releases/dbbfc524f1c6-R1D4x
t "r1-rollback current pattern refuses releases/7d92042fd110-R1D4x"       patno "$S/r1-rollback.sh" FROM releases/7d92042fd110-R1D4x
t "r1-rollback current pattern refuses the serving release (nothing to roll back)" patno "$S/r1-rollback.sh" FROM "releases/$SERVE_ID"
gate_line_ok() { [ -n "$1" ] && [ "$(printf '%s\n' "$1" | wc -l)" = 1 ]; }
hg_ok() { gate_line_ok "$1" || return 1; ( set -e; HEAD0=$2; eval "$1"; echo GATE-OPEN ) 2>&1 | grep -q GATE-OPEN; }
hg_no() { gate_line_ok "$1" || return 1; ! ( set -e; HEAD0=$2; eval "$1"; echo GATE-OPEN ) 2>&1 | grep -q GATE-OPEN; }
P1HEAD=$(sed -n '/^\[ "\$HEAD0" = "\$SERVE" ]/p' "$S/r1-p1-precheck.sh"); echo "  extracted P1 start-HEAD line: $P1HEAD"
t "P1 start-HEAD set accepts SERVE 7d92042f"   hg_ok "$P1HEAD" "$SERVE"
t "P1 start-HEAD set accepts OLD 17822b29"     hg_ok "$P1HEAD" "$OLD"
t "P1 start-HEAD set accepts CAND 18a018d6"    hg_ok "$P1HEAD" "$CAND"
t "P1 start-HEAD set refuses BASE dbbfc524 (never a release target)" hg_no "$P1HEAD" "$BASE"
t "P1 start-HEAD set refuses TESTED 69538980"  hg_no "$P1HEAD" "$TESTED"
P3S=$S/r1-p3-build.sh
TCA=$(sed -n "s/^\(TC_EVIDENCE='[^']*'\).*\$/\1/p" "$P3S"); TCG=$(sed -n '/^\[ "\$TC_EVIDENCE" != PENDING ]/p' "$P3S"); echo "  extracted P3: $TCA | $TCG"
tc_literal() { [ "$(printf '%s\n' "$TCA" | grep -c .)" = 1 ] && [ "$TCA" = "TC_EVIDENCE='PENDING'" ]; }
tc_run() { ( eval "$1"; eval "$TCG"; echo GATE-OPEN ) 2>&1; }
tc_stops() { local o; gate_line_ok "$TCG" || return 1; o=$(tc_run "$TCA"); ! grep -q GATE-OPEN <<< "$o" && grep -q '^STOP type-check evidence PENDING' <<< "$o"; }
tc_control() { local o; gate_line_ok "$TCG" || return 1; o=$(tc_run "TC_EVIDENCE=x"); grep -q GATE-OPEN <<< "$o"; }
tc_order() { local g l b n
  g=$(grep -nF '[ "$TC_EVIDENCE" != PENDING ]' "$P3S" | cut -d: -f1); l=$(grep -nF 'afldb_lease "$HOLD_ID" || exit 1' "$P3S" | cut -d: -f1); b=$(grep -nF 'tmux new-session' "$P3S" | cut -d: -f1)
  n=$(grep -cF -- '--typecheck-evidence "$TC_EVIDENCE"' "$P3S")
  [[ $g =~ ^[0-9]+$ && $l =~ ^[0-9]+$ && $b =~ ^[0-9]+$ ]] && [ "$g" -lt "$l" ] && [ "$l" -lt "$b" ] && [ "$n" = 1 ]; }
t "P3 TC_EVIDENCE literal is exactly 'PENDING' (one assignment line)" tc_literal
t "P3 guard line STOPs on the packet's own TC_EVIDENCE (evaluated: no GATE-OPEN, the STOP text is printed)" tc_stops
t "P3 guard line control: a non-PENDING value lets the line through (the line is not vacuous)" tc_control
t "P3 STOPs on PENDING before the lease and before the build (guard line < afldb_lease < tmux new-session); TC_EVIDENCE is used once, as --typecheck-evidence" tc_order
P3H=$(sed -n '/^\[ "\$(git rev-parse HEAD)" = "\$CAND" ]; \[ -z /p' "$P3S"); echo "  extracted P3 HEAD line: $P3H"
P4H=$(sed -n '/^{ \[ "\$(git rev-parse HEAD)" = "\$CAND" ] && \[ -z /p' "$S/r1-p4-gate-promote.sh"); echo "  extracted P4 HEAD line: $P4H"
# The line runs in a NEW bash process with set -euo pipefail at its top level, as in the script's main: set -e is inert in a
# subshell of t's condition context, which made run d4reh2 report P3's set -e line as open (a harness defect, not a P3 one).
cl_run() { ( cd "$W/a2" || exit 1; CAND=$CAND bash -c 'set -euo pipefail; eval "$1"; echo GATE-OPEN' cl-run "$1" ) 2>&1 | grep -q GATE-OPEN; }
cl_ok() { gate_line_ok "$1" || return 1; cl_run "$1"; }
cl_no() { gate_line_ok "$1" || return 1; ! cl_run "$1"; }
git -C "$W/a2" reset -q --hard "$BASE"
t "P3 HEAD check refuses a checkout at BASE dbbfc524 (clean)" cl_no "$P3H"
t "P4 HEAD check refuses a checkout at BASE dbbfc524 (clean)" cl_no "$P4H"
git -C "$W/a2" reset -q --hard "$OLD"
t "P3 HEAD check refuses a checkout at OLD 17822b29 (clean)"  cl_no "$P3H"
t "P4 HEAD check refuses a checkout at OLD 17822b29 (clean)"  cl_no "$P4H"
git -C "$W/a2" reset -q --hard "$CAND"
t "P3 HEAD check accepts a clean checkout at CAND 18a018d6"   cl_ok "$P3H"
t "P4 HEAD check accepts a clean checkout at CAND 18a018d6"   cl_ok "$P4H"
: > "$W/a2/untracked-d4-rehearsal"
t "P3 HEAD check refuses CAND with an untracked file (porcelain not empty)" cl_no "$P3H"
t "P4 HEAD check refuses CAND with an untracked file (porcelain not empty)" cl_no "$P4H"
rm -f "$W/a2/untracked-d4-rehearsal"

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
t "18a018d6 release supervisor = pinned $SUP_NEW and in its MANIFEST (P3b rule)" release_pins "$ROOT/releases/$NEW" "$CAND" "$SUP_NEW"
t "the stale 17822b29 decoy carries the SAME supervisor bytes (one blob at OLD and CAND), so only its revision tells it apart" release_pins "$ROOT/releases/$DECOY" "$OLD" "$SUP_NEW"
tn "P3b rule on the stale decoy against CAND (revision 17822b29 is not 18a018d6)" release_pins "$ROOT/releases/$DECOY" "$CAND" "$SUP_NEW"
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
tn "P1 identity with the 18a018d6 supervisor pin" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_NEW"
t "supervisor log names the 7d92042f release" bash -c "[[ '$(serving_line)' == *\"serving build $SERVE_B release $SERVE_ID revision $SERVE\"* ]]"
t "raw-head baseline on the old build (records /brownlow/1897 = 200 as the ISSUE-367 live control)" rawhead_run "$CHK/.env" "$PORT" baseline "$W/bl.json" 1897 ""
cp "$W/bl.json" "$W/sunday.json"
p6ok() { local g; g=$(p6_tick "$CHK/.env" "$PORT"); echo "  tick: $g"; [ "$g" = 'health=200:ok seasons=200:title-ok brownlow=200:title-ok' ]; }
t "P6 tick on the old build" p6ok

echo "-- E. P2: the real fast-forward in the disposable checkout (start OLD 17822b29, PREP = BASE, target exactly CAND)"
p2() { bash -c 'set -euo pipefail; export R1_LIB_ONLY=1; . "$1"; p2_checks "$2" "$3"' _ "$S/r1-p2-ff.sh" "$1" "$2"; }
p2_to_cand() { p2 "$CHK" "$BASE" && head_is "$CHK" "$CAND" && ! head_is "$CHK" "$BASE" && [ -z "$(git -C "$CHK" status --porcelain)" ]; }
p2_idem() { local o; o=$(p2 "$CHK" "$BASE"); echo "$o" | tail -n 3; grep -q 'NOTE start HEAD already CAND' <<< "$o" && head_is "$CHK" "$CAND"; }
p2_second() { head_is "$W/chk2" "$SERVE" && p2 "$W/chk2" "$BASE" && head_is "$W/chk2" "$CAND"; }
clean_and_at() { head_is "$CHK" "$1" && [ -z "$(git -C "$CHK" status --porcelain)" ]; }
dirty_and_at() { head_is "$CHK" "$1" && [ -n "$(git -C "$CHK" status --porcelain)" ]; }
tn "P2 with an unexpected origin/main pin (remote drift stop)" p2 "$CHK" 0123456789abcdef0123456789abcdef01234567
t "after the refusal the checkout is still OLD 17822b29" head_is "$CHK" "$OLD"
git -C "$CHK" reset -q --hard "$BASE"
tn "P2 from a checkout at BASE dbbfc524 (N6: BASE is never a start state)" p2 "$CHK" "$BASE"
t "after the N6 refusal HEAD is unchanged (still BASE) and the tree is clean" clean_and_at "$BASE"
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
RV=$(cd "$CHK" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1); RC=$?; echo "$RV" | tail -n 2
t "18a018d6 revalidate CLI against the old-build cluster: 2/2, ordinals 1 and 2" revalidate_ordinals "$RV" "$RC" 2026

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

echo "-- G. restart = the 18a018d6 supervisor from the 18a018d6 release"
systemctl --user restart "$UNIT" && up
echo "serving line: $(serving_line)"
t "P5 identity: primary in releases/$NEW, supervisor 4e8ea9b5, workers 1 and 2, names 1/1" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$NEW")" "$SUP_NEW"
t "supervisor log names the 18a018d6 release and revision" bash -c "[[ '$(serving_line)' == *\"serving build $NEWB release $NEW revision $CAND\"* ]]"
t "the checkout is at CAND (P2 moved it) and its supervisor is the one blob 4e8ea9b5" bash -c "[ \"\$(git -C '$CHK' rev-parse HEAD)\" = $CAND ] && [ \"\$(sha256sum < '$CHK/deploy/server-cluster.mjs' | cut -c1-64)\" = $SUP_NEW ]"
RV=$(cd "$CHK" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1); RC=$?; echo "$RV" | tail -n 2
t "P5 check 4: 2/2, ordinals 1 and 2" revalidate_ordinals "$RV" "$RC" 2026
t "raw-head check: titles, robots, winner, 14 badges, genuine 404s, sitemap codes, /brownlow/1897 now 404" rawhead_run "$CHK/.env" "$PORT" check "$W/bl.json" 1897 "$W/sunday.json"
t "P6 tick on the new build" p6ok
t "S9 (loopback seam): serving $NEWB, $SERVE_B 404" env S9_BASE="http://127.0.0.1:$PORT" bash "$S/r1-s9-public-smoke.sh" "$NEWB" "$SERVE_B"
COOKIE=$( ( set -a; . "$CHK/.env"; set +a; "$NODE" -e 'const c=require("node:crypto");const p=Buffer.from(JSON.stringify({v:1,kind:"beta",sub:"d4-reh",exp:Math.floor(Date.now()/1000)+900,epoch:1}));process.stdout.write("afldb_beta="+p.toString("base64url")+"."+c.createHmac("sha256",process.env.AFLDB_SESSION_SECRET).update(p).digest().toString("base64url"))' ) )
if [ -d "$NM/@playwright/test" ]; then
  t "browser runner (headless seam, desktop + mobile): VERDICT PASS" env R1_BROWSER_BASE="http://127.0.0.1:$PORT" R1_BROWSER_COOKIE="$COOKIE" R1_HEADLESS=1 \
    R1_PLAYWRIGHT="$NM/@playwright/test" R1_BROWSER_OUT="$W/browser" "$NODE" "$S/r1-browser.cjs" 1897
  ls "$W/browser" 2>/dev/null | tr '\n' ' '; echo
else sk "browser runner (headless seam): $NM/@playwright/test is absent, so the runner cannot load Playwright (VISUAL: UNVERIFIED for this rehearsal; not a failure)"; fi

echo "-- H. rollback (real release.mjs) and restart = the 7d92042f supervisor again"
"$NODE" "$RELM" rollback --attended --to "$SERVE_ID" --ledger-head 118_fixtures_unconfirmed_participants.sql --root "$ROOT" --skip-host-gate "d4 rehearsal sandbox"
t "links current=$SERVE_ID previous=$NEW" links_are "$SERVE_ID" "$NEW"
t "before the restart the 18a018d6 supervisor still serves" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$NEW")" "$SUP_NEW"
systemctl --user restart "$UNIT" && up
echo "serving line: $(serving_line)"
t "rollback verify 3: primary in the 7d92042f release, supervisor d82f24c4, workers 1 and 2" serving_identity "$UNIT" "$(realpath "$ROOT/releases/$SERVE_ID")" "$SUP_OLD"
t "supervisor log names the 7d92042f release again" bash -c "[[ '$(serving_line)' == *\"serving build $SERVE_B release $SERVE_ID revision $SERVE\"* ]]"
RV=$(cd "$CHK" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1); RC=$?
t "rollback verify 4: 18a018d6 CLI against the rolled-back cluster 2/2" revalidate_ordinals "$RV" "$RC" 2026
t "raw-head check after rollback (no ISSUE-367 controls)" rawhead_run "$CHK/.env" "$PORT" check "$W/bl.json" none "$W/sunday.json"
tn "raw-head check after rollback WITH the 1897 control (the old build serves it: the control has teeth)" rawhead_run "$CHK/.env" "$PORT" check "$W/bl.json" 1897 ""
t "S9 after rollback: serving $SERVE_B, $NEWB 404" env S9_BASE="http://127.0.0.1:$PORT" bash "$S/r1-s9-public-smoke.sh" "$SERVE_B" "$NEWB"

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
p4_pending_literals() { [ "$(grep -c "^CUTOFF_LOCAL='PENDING'" "$P4")" = 1 ] && [ "$(grep -c "^RESTART_BY_LOCAL='PENDING'" "$P4")" = 1 ] \
  && ( R1_LIB_ONLY=1; . "$P4"; [ "$CUTOFF_LOCAL" = PENDING ] && [ "$RESTART_BY_LOCAL" = PENDING ] ); }
p4_stops() { local out rc; out=$(p4c "$P4" "$1" "${2:-}"); rc=$?; echo "  p4_cutoff '$1'${2:+ ($2)} -> rc=$rc: $out"
  [ "$rc" = 1 ] && [[ $out == STOP* ]] && { [ -z "${3:-}" ] || grep -q -- "$3" <<< "$out"; }; }
t "the shipped P4 has CUTOFF_LOCAL and RESTART_BY_LOCAL both 'PENDING' (one line each; read back by sourcing)" p4_pending_literals
t "p4_cutoff PENDING -> rc 1 and the PENDING STOP line" p4_stops PENDING "" '^STOP promotion cutoff PENDING: no sitting date or window is approved'
t "p4_cutoff PENDING with the restart label -> rc 1, 'STOP restart deadline PENDING'" p4_stops PENDING 'restart deadline' '^STOP restart deadline PENDING'
for bad in '' 'tomorrow' '2026-12-08' '2026-12-08 11:30:00' '2026-02-30 11:30' '2026-10-04 02:30'; do
  t "p4_cutoff '$bad' -> rc 1, STOP" p4_stops "$bad"
done
FIXV='2026-12-08 11:30'   # FIXTURE value, not an approved window
CEXP=$(TZ=Australia/Melbourne date -d "$FIXV" +%s); CUTC=$(date -u -d '2026-12-08T00:30:00Z' +%s)
p4_fixture_ok() { local out rc; out=$(p4c "$P4" "$FIXV" ""); rc=$?; echo "  p4_cutoff 'FIXTURE value' '$FIXV' -> rc=$rc $out (date -d: $CEXP; 00:30Z: $CUTC)"
  [ "$rc" = 0 ] && [[ $out =~ ^[0-9]{10}$ ]] && [ "$out" = "$CEXP" ] && [ "$out" = "$CUTC" ]; }
t "p4_cutoff 'FIXTURE value' '$FIXV' -> rc 0, ten digits, equal to TZ=Australia/Melbourne date -d and to 00:30Z (AEDT = UTC+11)" p4_fixture_ok
p4bc() { ( R1_LIB_ONLY=1; . "$P4"; p4_before_cutoff "$@" ); }
p4bc_malformed() { p4bc abc 1234567890123; [ $? = 2 ] || return 1; p4bc "$CEXP" 123; [ $? = 2 ]; }
t "p4_before_cutoff at exactly CUTOFF*1000 -> 0 (hh:mm:00.000 is permitted)"        p4bc "$CEXP" "${CEXP}000"
t "p4_before_cutoff 1 ms before the cutoff -> 0"                                     p4bc "$CEXP" "$(( CEXP * 1000 - 1 ))"
tn "p4_before_cutoff 1 ms after the cutoff -> non-zero (refused from 1 ms later)"    p4bc "$CEXP" "$(( CEXP * 1000 + 1 ))"
t "p4_before_cutoff rejects a malformed epoch or ms value with exit 2"               p4bc_malformed
# The FIXTURE mutation: a copy of P4 in the private workspace whose two literals hold a FIXTURE value, every changed line labelled.
MUT=$W/mutated; MCTL=$W/control; mkdir -p "$MUT" "$MCTL"; cp -a "$S"/. "$MUT"/; cp -a "$S"/. "$MCTL"/
sed -e "s|^CUTOFF_LOCAL='PENDING'.*\$|CUTOFF_LOCAL='2026-12-08 11:30'   # FIXTURE-NOT-APPROVED|" \
    -e "s|^RESTART_BY_LOCAL='PENDING'.*\$|RESTART_BY_LOCAL='2026-12-08 11:35'   # FIXTURE-NOT-APPROVED|" \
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
mut_manifest_fails() { [ "$MRC" != 0 ] && grep -qx 'r1-p4-gate-promote.sh: FAILED' <<< "$MOUT" && [ "$(grep -c ': OK$' <<< "$MOUT")" = 10 ]; }
t "the manifest against a directory holding the fixture copy FAILS (rc non-zero; r1-p4-gate-promote.sh: FAILED; the other ten members OK): a fixture-dated packet cannot pass the printed section 0 pin" mut_manifest_fails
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

echo "-- K. (not run) R6 amendment gates"
echo "NOTE section K of the 17822b29 rehearsal (the R6 amendment gates) is not run here: R6 is NO-GO and is not amended for 18a018d6, and r1-g0-dump.sh (the G0 pick tests) is not in this packet."
DONE=1
exit 0
