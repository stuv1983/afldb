#!/usr/bin/env bash
# wg-r8-defects.sh WS (ISSUE-351, C8 r9): shows on the unchanged C8 r8 files (7245b1bc) the defects that part 2 of the external review names, before they were corrected.
# WS holds the r8 packet and harness (git archive of 149c4c2d1) and this one file beside them. "SHOWN" = the defect happens. Against r9 the harness of r9 is the test.
WS=${1:?WS}; . "$(dirname "$0")/wg-lib.sh"; NS_=0; NN=0
[ "$(sha256sum < "$S/SHA256SUMS" | cut -c1-16)" = f6dc1736d3b917a3 ] || die "these are not the scripts of C8 r8"
d() { local n=$1; shift; if "$@"; then NS_=$((NS_+1)); echo "WGD SHOWN $n"; else NN=$((NN+1)); echo "WGD NOT-SHOWN $n"; printf '%s\n' "$OUT" | tail -n 8 | sed 's/^/   | /'; fi; }
echo "== wg-r8-defects $(date -u +%FT%TZ) scripts $(sha256sum < "$S/SHA256SUMS" | cut -c1-16)"
ev() { echo "wgev1:$NEW:$INVN:$(date +%s):$(printf a%.0s {1..64})"; }; REST='printf "%032d" 7 > "$F/unit/InvocationID"'; W0='eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { wg_write0 "$@"; '
mkdir "$RUN/h"; nm() { OUT=$(HOME=$RUN/h bash "$S/r1-next-morning.sh" "$@" 2>&1); RC=$?; }
nm pause-open 2027-01-05; nm pause-close 'OD16 STOP timer=active service=failed enabled=enabled'; d "R8-01: a failed update without any next run closes the pause" is 0 "PAUSE CLOSED"; nm pause-check; d "R8-01: ... and row N may start" is 0 "PAUSE NONE"
clean; g set 118 $HOLD; OUT=$(mig); serve_new; status_pass "$NEW" $INVN; g clear accepted "$(tok)" "$NEW" $INVN "$(ev)"; g set 119; g clear accepted "$(tok)" "$NEW" $INVN "$(ev)"
d "R8-03: an acceptance from before the present suspension clears it, seconds after it was set" is 0 "WG RESULT CLEARED (accepted)"
g set 119; hook "$W0 $REST; }" clear accepted "$(tok)" "$NEW" $INVN "$(ev)"; d "R8-03: the service restarts at the commit: the role is left enabled" role "$OFF"
g set 119; serve_new; hook "$W0 $REST; kill -9 \$\$; }" clear accepted "$(tok)" "$NEW" $INVN "$(ev)"; g state; d "R8-03: killed there too: state reports a normal open state, exit 0" is 0 "WG STATE OPEN"
serve_new; SIT=$RUN/sit; mkdir -p "$SIT/s9-promote"; z=$(date -u -d '32 minutes ago' +%FT%TZ); printf '== R1 P5 %s\nx %s\ninvocation = %s\nP5 RESULT ACCEPT PASS (1-5)\n' "$z" "$NEW" $INVN > "$SIT/acc-p5.txt"
printf '== R1 rawhead check %s u\nRAWHEAD SERVING-BEFORE release=%s invocation=%s\nRAWHEAD RESULT check PASS\nRAWHEAD SERVING-AFTER release=%s invocation=%s\n' "$z" "$NEW" $INVN "$NEW" $INVN > "$SIT/acc-rawhead.txt"
{ echo "== R1 P6 $z release $NEW invocation $INVN since x"; for i in 0 1 2 3; do echo "tick $i $(date -u -d "$z + $((i * 580)) seconds" +%FT%TZ) ActiveState=active NRestarts=0 InvocationID=$INVN MemoryCurrent=1"; done; echo 'P6 RESULT OBSERVATION PASS (4 ticks)'; } > "$SIT/acc-p6.txt"
printf '== R1 S9 %s base x (live) serving %s evidence y\nS9 RESULT PASS\n' "$z" "${NEW#*-}" > "$SIT/s9-promote/s9.txt"; printf 'BROWSER CONFIG origin=https://beta.afldb.com mode=live out=x\nVERDICT PASS 12/12 (x)\n' > "$SIT/acc-browser.txt"; echo 'JOURNAL PASS rc=0 entries=0' > "$SIT/acc-journal.txt"
g evidence "$SIT" "$NEW" $INVN; d "R8-03: ticks over 29 minutes count as the half hour" is 0 "WG EVIDENCE"
# the shipped rollback, with its folders and node pointed at the fixture; node stands in for CAND's release.mjs
cat > "$RUN/node" <<'N'
#!/usr/bin/env bash
R=$F/releases; case " $* " in *" verify "*) exit 0;; *" rollback "*) p=$(readlink "$R/current"); ln -sfn releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU "$R/current"; ln -sfn "$p" "$R/previous"; echo '{"op":"rollback","id":"7d92042fd110-XWruOm_9nLCSMY8nGPqYU"}' >> "$R/events.log"
  L=119_draftguru_gate_app_read.sql; echo "release: ledger: the database is 1 migration(s) ahead of the target ($L applied, target built at 118_fixtures_unconfirmed_participants.sql); accepted with --accept-schema-ahead $L";; *) exit 9;; esac
N
chmod 700 "$RUN/node"; export F
sed -e "s#^N=/home/arm/[^;]*; export PATH=[^;]*;#N=$RUN/node;#" -e "s#^CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases;#CHK=$WS/co; ROOT=$F/releases;#" "$S/r1-rollback.sh" > "$RUN/rb.sh"
sed -n '/^main() {/,/^}/p' "$RUN/rb.sh" | grep -q '/home/arm' && die "the rollback still names a folder of the host"
rb() { OUT=$(timeout 120 bash -c 'export R1_LIB_ONLY=1; . "$RUN/rb.sh"; hostname() { echo afldb-prod; }; id() { case $1 in -un) echo arm;; *) command id "$@";; esac; }; main "$@"' rb "$@" < /dev/null 2>&1); RC=$?; }
clean; OUT=$(mig); serve_new; echo failed > "$F/unit/ActiveState"; sess $IMP 60; rb links
d "R8-02: a cleared 119 release is down, writers are open, a job is connected: the rollback goes ahead and tells the owner to restart" is 0 "ROLLBACK RESULT LINKS SWITCHED" "OWNER NOW: RESTART"
d "R8-02: ... the old release is current at 119, and the import role can still log in and write" bash -c '[ "$1" = t ] && [ "$2" = "releases/$3" ] && [ "$4" = wrote ]' _ "$(login)" "$(readlink "$F/releases/current")" "$OLD" "$(as $IMP -c BEGIN -c "UPDATE players SET notes = notes WHERE false" -c "SELECT 'wrote'" -c ROLLBACK)"; endsess
clean; g set 118 $HOLD; OUT=$(mig); serve_new; status_pass "$NEW" $INVN; K=$(tok); hook 'eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { : > "$RUN/inwrite"; sleep 6; wg_write0 "$@"; }' state
printf '%s\n' 'eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { : > "$RUN/inwrite"; sleep 8; wg_write0 "$@"; }' > "$RUN/hook.sh"; (WGT_HOOK=$RUN/hook.sh bash "$RUN/g.sh" clear accepted "$K" "$NEW" $INVN "$(ev)" > "$RUN/c.out" 2>&1 < /dev/null) & CP=$!
for _ in $(seq 100); do [ -e "$RUN/inwrite" ] && break; sleep 0.1; done; rb links; wait $CP; OUT="$OUT
$(cat "$RUN/c.out")"; d "R8-03: a rollback runs in the middle of a clear: the old release is current and the role is enabled" eval '[ "$(readlink "$F/releases/current")" = "releases/$OLD" ] && role "$OFF"'
git clone -q --shared --no-checkout "$WS/co" "$RUN/refs"; C=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; PREP=$(git -C "$RUN/refs" rev-parse "$C~1"); git -C "$RUN/refs" update-ref refs/remotes/origin/main "$C"; git -C "$RUN/refs" update-ref refs/remotes/r1-hold/prep "$PREP"
B=$(tr -d '\r' < "$WS/RUNBOOK.md" | awk '/^# BLOCK m119-refs /{f=1} f&&/^```$/{exit} f'); exec 4>> "$RUN/refs/.git/r1-m119.lock"; flock 4; OUT=$(cd "$RUN/refs" && PREP=$PREP bash -c "$B" 2>&1 4>&-); RC=$?; exec 4>&-; d "A04: the manual repair changes the refs while a row 5a holds its lock" is 0 "REFS RESTORED"
OUT=; d "R8-02: the runbook tells the operator to roll back first and suspend afterwards" grep -qF 'If the site is down: R1 and the restart first, then `G set 119` at once' "$WS/RUNBOOK.md"
hold_off; unguard; echo "WGD RESULT r8 defects: $NS_ shown, $NN not shown"; [ $NN = 0 ]
