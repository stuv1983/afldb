#!/usr/bin/env bash
# part1-test.sh SCRIPTS-DIR RUNBOOK REPO NODE: the corrections after Astra's review part 1 (30 Dec 2026), each finding with the failure it describes.
# Linux, as an ordinary user, in a private temporary directory. No production, no database, no network: the "origin" is a bare repository made here.
# REPO holds CAND-M and a later main as Git objects (only read: everything written goes into clones that borrow its objects).
# Run against the scripts of 28 December it must fail; against the corrected ones it must pass. Last line PART1 TEST RESULT PASS or FAIL.
set -uo pipefail; export LC_ALL=C
S=$(realpath "${1:?scripts}"); RBK=$(realpath "${2:?RUNBOOK}"); REPO=$(realpath "${3:?repository}"); NODE=$(realpath "${4:?node}"); T=${5:?a main commit}
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; OM=refs/remotes/origin/main; HR=refs/remotes/r1-hold/prep; [ "$(id -u)" != 0 ] || exit 2
W=$(mktemp -d) || exit 2; trap 'rm -rf "$W"' EXIT; NP=0; NF=0; O=; RC=0
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t GIT_CONFIG_GLOBAL=/dev/null
t() { local n=$1; shift; if "$@"; then NP=$((NP + 1)); echo "P1T PASS $n"; else NF=$((NF + 1)); echo "P1T FAIL $n"; printf '%s\n' "$O" | tail -n 8 | cut -c1-260 | sed 's/^/    | /'; fi; }
has() { local x; for x in "$@"; do grep -qF -- "$x" <<< "$O" || return 1; done; }
hasnt() { local x; for x in "$@"; do ! grep -qF -- "$x" <<< "$O" || return 1; done; }
echo "== part1-test $(date -u +%FT%TZ) scripts manifest $(sha256sum < "$S/SHA256SUMS" | cut -c1-16) main ${T:0:12}"

echo "[A01] the rollback's links block, cut out of the script, with CAND's own release.mjs failing or dying between any two of its steps"
OLD=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; NEW=3439bb3f3c5e-FixtureBuild; TB=$W/tb; mkdir "$TB"; git -C "$REPO" archive "$CAND" deploy tools/build package.json | tar -x -C "$TB"
RBLK=$(sed -n '/^    FROM=\$(readlink "\$ROOT\/current"); echo "current before: \$FROM"$/,/^    exit \$LRC;;$/p' "$S/r1-rollback.sh" | sed '$ s/;;$//')
t "the block was found" test "$(wc -l <<< "$RBLK")" -gt 20
eval "$(sed -n '/^rb_end() {/,/^main() {$/p' "$S/r1-rollback.sh" | sed '$d')"; t "its helpers were found" eval 'declare -F rb_end rb_tool > /dev/null'
cat > "$W/fault.mjs" <<'M'
import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module';
const at = process.env.RB_FAULT; const { renameSync, appendFileSync, rmSync, symlinkSync } = fs; const log = console.log; let n = 0;
const hit = (w) => { if (w !== at) return; if (process.env.RB_HOW === 'kill') process.kill(process.pid, 'SIGKILL'); throw Object.assign(new Error(`injected at ${w}`), { code: 'EIO' }); };
fs.renameSync = (a, b) => { const l = String(b).split('/').pop(); hit(`before-${l}`); renameSync(a, b);
  if (l === 'current' && at === 'foreign') { rmSync(b); symlinkSync('releases/elsewhere', b); throw new Error('injected foreign link'); } hit(`after-${l}`); };
fs.appendFileSync = (...a) => { n += 1; hit(`before-event-${n}`); return appendFileSync(...a); };
console.log = (...a) => { if (String(a[0]).includes('ROLLED BACK to')) hit('after-events'); log(...a); };
syncBuiltinESMExports();
M
cat > "$W/node" <<M
#!/bin/bash
[ "\$2" = rollback ] || exec "$NODE" "\$@" --root "\$RB_ROOT"
exec env NODE_OPTIONS=--import=$W/fault.mjs "$NODE" "\$@" --root "\$RB_ROOT" --skip-host-gate fixture
M
chmod +x "$W/node"
cat > "$W/mk.mjs" <<M
import { createHash } from 'node:crypto'; import fs from 'node:fs';
const [root, id, head] = process.argv.slice(2); const d = \`\${root}/releases/\${id}\`; const b = id.slice(13);
fs.mkdirSync(\`\${d}/.next/standalone/.next\`, { recursive: true }); fs.mkdirSync(\`\${d}/deploy\`);
fs.writeFileSync(\`\${d}/.next/standalone/server.js\`, '//'); fs.writeFileSync(\`\${d}/.next/standalone/.next/BUILD_ID\`, b); fs.writeFileSync(\`\${d}/deploy/server-cluster.mjs\`, '//');
const { hashTree } = await import('$TB/deploy/release.mjs'); const text = hashTree(d).map((e) => \`\${e.sha256}  \${e.path}\\n\`).join('');
fs.writeFileSync(\`\${d}/MANIFEST.sha256\`, text);
fs.writeFileSync(\`\${d}/release.json\`, JSON.stringify({ id, revision: id.slice(0, 12).padEnd(40, '0'), buildId: b, migrationHead: head, manifest: { sha256: createHash('sha256').update(text).digest('hex'), files: 3 } }));
M
grep -q "const MANIFEST = 'MANIFEST.sha256'" "$TB/deploy/release.mjs" || sed -i "s/MANIFEST.sha256/$(sed -n "s/^const MANIFEST = '\(.*\)';.*/\1/p" "$TB/deploy/release.mjs")/" "$W/mk.mjs"
root() { R=$W/root; rm -rf "$R"; mkdir -p "$R/releases"; "$NODE" "$W/mk.mjs" "$R" $NEW 119_draftguru_gate_app_read.sql && "$NODE" "$W/mk.mjs" "$R" $OLD 118_fixtures_unconfirmed_participants.sql && ln -s releases/$NEW "$R/current" && ln -s releases/$OLD "$R/previous" && : > "$R/events.log"; }
links() { O=$( ( set -euo pipefail; trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR; export RB_ROOT=$R RB_FAULT=${1:-none} RB_HOW=${2:-throw}; N=$W/node; CHK=$W; ROOT=$R; LEDGER=119_draftguru_gate_app_read.sql; SUP_OLD=x
  SB=$TB; TB=; XT=rb_end; ! declare -F rb_exit > /dev/null || XT=rb_exit   # TB is the block's own variable: its exit removes what it names
  # C8 r12 (R11-03): CLEAN=1: the tool directory cannot be removed. RECF=verify|rollback: during that call of the tool the private file, made and begun before, can no longer be written (RECH=gone: it is taken away); RECF=status: everything is written, and the recorder still fails
  case ${RECF:-} in '') ;; status) tee() { command tee "$@"; return 3; };; *) eval "$(declare -f rb_tool | sed '1s/rb_tool/rb_tool0/')"; rb_tool() { case "$* " in *"/release.mjs $RECF "*) if [ "${RECH:-}" = gone ]; then rm -f -- "$EVF"; else chmod 400 "$EVF"; fi;; esac; rb_tool0 "$@"; };; esac
  if [ "${EM:-0}" = 1 ]; then RBG=5; EMG=1; RBM=0; trap $XT EXIT; EDEC=EMG-0001; HOME=$W/eh; mkdir -p "$HOME"; rb_dbdown() { return "${DBUP:-0}"; }; rb_still() { :; }; rb_answers() { echo "STOP the database server answers; nothing was moved"; }; fi
  r1_bind_tools() { R1_TB=$W/tbl; rm -rf "$R1_TB"; cp -a "$SB" "$R1_TB"; [ "${CLEAN:-0}" = 0 ] || { mkdir "$R1_TB/x"; : > "$R1_TB/x/y"; chmod 500 "$R1_TB/x"; }; }; serving_identity() { return "${SERVING:-1}"; }; eval "$RBLK" ) 2>&1); RC=$?; }
owed() { has 'ROLLBACK RESULT LINKS SWITCHED' 'OWNER NOW: RESTART block' && [ "$(readlink "$R/current")" = releases/$OLD ]; }
no_owed() { hasnt 'LINKS SWITCHED' 'OWNER NOW' && [ "$(readlink "$R/current")" = releases/$NEW ] && [ "$RC" = 1 ]; }
root; links; t "control: nothing fails: the restart is owed, exit 0" eval 'owed && [ $RC = 0 ] && has "ROLLBACK LEDGER PASS" "D-R5:" && hasnt INCOMPLETE'
t "A12: the ledger line says that the head was supplied and the live database not read" has 'SUPPLIED ledger head' 'the live database was not read'
for how in throw kill; do
  for f in before-event-1 before-current; do root; links $f $how; t "$how $f: nothing moved: no restart is asked for, exit 1" no_owed; done
  for f in after-current before-previous after-previous before-event-2 after-events; do root; links $f $how; t "$how $f: current is the old release: the restart is owed, and the rest is named" eval 'owed && [ $RC = 4 ] && has "ROLLBACK INCOMPLETE:" "D-R5:"'
    first=$(grep -nE 'LINKS SWITCHED|INCOMPLETE|injected' <<< "$O" | head -n 1); t "  ... and stands first" grep -q 'LINKS SWITCHED' <<< "$first"
    links; t "  ... the same command again (the session was lost) asks for it again" eval 'owed && [ $RC = 4 ]'; done; done
SERVING=0 links; t "again after the restart: no second restart" eval 'has "NO restart is owed" && hasnt "OWNER NOW" && [ $RC = 4 ]'
# C8 r10 (R9-01): the same faults in the emergency form: whatever happens to the tool, nothing tells anybody to restart, and the prohibition is the last line
ni() { hasnt systemctl 'status --expect' 'activation window' 'OWNER NOW' 'ALREADY RESTARTED' && ! grep -i restart <<< "$O" | grep -qvE '[Dd]o NOT restart|(NOTHING|nothing) is restarted|NO restart is owed' && grep -qE '^ROLLBACK EMERGENCY END .*Do NOT restart' <<< "$(tail -n 1 <<< "$O")"; }
root; EM=1 links; t "R9-01 emergency, nothing fails: moved, no instruction, exit 6" eval 'ni && [ $RC = 6 ] && has "ROLLBACK LEDGER PASS" "LINKS MOVED, NOT GUARDED" && grep -q "systemctl restart afldb" "$W"/eh/r1-rollback-emergency-*'
SERVING=0 EM=1 links; t "R9-01 emergency again, although a service seems to run from the old release: still the prohibition" eval 'ni && [ $RC = 6 ]'
root; DBUP=1 EM=1 links; t "R9-02 the database answers directly before the move: refused, nothing moved" eval 'ni && [ $RC = 1 ] && [ "$(readlink "$R/current")" = releases/$NEW ]'
for how in throw kill; do for f in before-event-1 before-current; do root; EM=1 links $f $how; t "R9-01 emergency, $how $f: nothing moved, no instruction, exit 1" eval 'ni && [ $RC = 1 ] && [ "$(readlink "$R/current")" = releases/$NEW ]'; done
  for f in after-current before-previous after-previous before-event-2 after-events; do root; EM=1 links $f $how; t "R9-01 emergency, $how $f: moved, no instruction, exit 6" eval 'ni && [ $RC = 6 ] && has "ROLLBACK INCOMPLETE:" && [ "$(readlink "$R/current")" = releases/$OLD ]'; done; done
# C8 r12 (review R11-03): the prohibition depends neither on the clean-up nor on the recording, and neither changes the result
left() { has "RECORD the private tool directory $W/tbl could not be removed"; }; unlock() { chmod -f 700 "$W/tbl/x"; }; rb_moved() { [ "$(readlink "$R/current")" = releases/$1 ]; }
root; CLEAN=1 EM=1 links; t "R11-03 emergency, moved, and the tool directory cannot be removed: exit 6 as without that, the failure is named, the prohibition last" eval 'ni && [ $RC = 6 ] && left && rb_moved $OLD'; unlock
root; CLEAN=1 DBUP=1 EM=1 links; t "R11-03 emergency, refused, and the same failure: exit 1 as without it, the prohibition last" eval 'ni && [ $RC = 1 ] && left && rb_moved $NEW'; unlock
root; CLEAN=1 EM=1 links after-current; t "R11-03 emergency, the tool fails after the move, and the same failure: exit 6, both named, the prohibition last" eval 'ni && [ $RC = 6 ] && left && has "ROLLBACK INCOMPLETE: release.mjs exited" && rb_moved $OLD'; unlock
root; CLEAN=1 links; t "R11-03 ordinary form, the same failure: the restart is owed, exit 0, the failure is named" eval 'owed && [ $RC = 0 ] && left && hasnt EMERGENCY'; unlock
root; RECF=rollback EM=1 links; t "R11-03 emergency, the private file can no longer be written during the move: moved, exit 6, the recorder's own exit is named, the prohibition last" eval 'ni && [ $RC = 6 ] && has "RECORDING FAILED" "the recorder (tee) ended with exit 1" "does not hold all" && rb_moved $OLD'
root; RECF=rollback RECH=gone EM=1 links; t "R11-03 emergency, the private file is gone during the move: named, exit 6, the prohibition last" eval 'ni && [ $RC = 6 ] && has "RECORDING FAILED" "its first line, written when it was made, is not there" && rb_moved $OLD'
root; RECF=status EM=1 links; t "R11-03 emergency, all is written but the recorder reports an error before the move: named, stopped, nothing moved, the prohibition last" eval 'ni && [ $RC = 1 ] && has "RECORDING FAILED" "exit 3" "nothing was moved yet" && hasnt "does not hold all" && rb_moved $NEW'
root; RECF=verify EM=1 links; t "R11-03 emergency, the private file can no longer be written before the move: stopped, nothing moved, the prohibition last" eval 'ni && [ $RC = 1 ] && has "RECORDING FAILED" "nothing was moved yet" && rb_moved $NEW'
root; RECF=rollback CLEAN=1 EM=1 links after-current kill; t "R11-03 emergency, tool, recorder and clean-up all fail: all three named, exit 6, the prohibition last" eval 'ni && [ $RC = 6 ] && left && has "RECORDING FAILED" "ROLLBACK INCOMPLETE: release.mjs exited 137" && rb_moved $OLD'; unlock
root; EM=1 links; t "R11-03 control: nothing fails: no RECORD of a failure" eval 'ni && [ $RC = 6 ] && hasnt "RECORDING FAILED" "could not be removed" && [ ! -e "$W/tbl" ]'
root; EM=1 links foreign; t "R9-01 emergency, current names neither release: no instruction, exit 1" eval 'ni && [ $RC = 1 ] && has "do NOT restart"'
root; links foreign; t "current names neither release: do NOT restart" eval 'has "do NOT restart" && hasnt "OWNER NOW" && [ $RC = 1 ]'
root; links before-previous; VBLK=$(sed -n '/^    PREV=\$(readlink "\$ROOT\/previous") || PREV=unreadable$/,/^    \[ "\$NEWB" = "\$PB" \]/p' "$S/r1-rollback.sh")
vb() { O=$( (ROOT=$R NEWB=$1; eval "$VBLK"; echo THROUGH) 2>&1); }
vb FixtureBuild; t "verify after a half finished links run finds the build by its id" eval '[ -n "$VBLK" ] && has THROUGH "an incomplete links run"'; vb Other; t "  ... and refuses another id" eval '[ -n "$VBLK" ] && hasnt THROUGH && has "is not the BUILD_ID"'

echo "[A03 A04 A05 A06] the migration bracket on a clone"
C=$W/c; git clone -q --shared --no-checkout "$REPO" "$C" 2> /dev/null; g() { git -C "$C" "$@"; }; g remote set-url origin /nonexistent
OTHER=$(g rev-parse "$CAND^"); mkc() { local b x; b=$(echo '-- fixture' | g hash-object -w --stdin); export GIT_INDEX_FILE=$W/idx; g read-tree "$1"; g update-index --add --cacheinfo "100644,$b,src/db/migrations/$2"; x=$(g write-tree); unset GIT_INDEX_FILE; g commit-tree "$x" -p "$1" -m f; }
T121=$(mkc "$T" 121_fixture.sql); NEWER=$(g commit-tree "$T^{tree}" -p "$T" -m newer)
refs() { g update-ref "$OM" "$1"; if [ "$2" = none ]; then g update-ref -d $HR 2> /dev/null; else g update-ref $HR "$2"; fi; }; are() { [ "$(g rev-parse $OM) $(g rev-parse --verify -q $HR || echo none)" = "$1 $2" ]; }
lib() { O=$(cd "$W" && bash -c 'export R1_LIB_ONLY=1; . "$0"; M_CAND='$CAND'; M_PREP='"${PREP:-$T}"'; C=$1; eval "$2"' "$S/r1-m119-migrate.sh" "$C" "$1" 2>&1); RC=$?; }
refs $T none; lib 'm119_bracket_open "$C" && m119_bracket_close "$C"'; t "control: opens and closes" eval '[ $RC = 0 ] && are $T none'
refs $CAND $T; lib 'm119_bracket_open "$C"'; t "an interrupted run (origin/main CAND, hold PREP) is repaired, then opened" eval '[ $RC = 0 ] && has REPAIR "BRACKET OPEN" && are $CAND $T'
refs $T $T; lib 'm119_bracket_open "$C"'; t "the same after a fetch (origin/main PREP)" eval '[ $RC = 0 ] && has REPAIR'
refs $CAND $OTHER; lib 'm119_bracket_open "$C"'; t "A03: a hold that is not the verified PREP: STOP, both refs as they were" eval '[ $RC = 1 ] && has STOP && hasnt REPAIR && are $CAND $OTHER'
refs $NEWER $T; lib 'm119_bracket_open "$C"'; t "A03: origin/main is neither CAND nor PREP: STOP, both refs as they were" eval '[ $RC = 1 ] && has STOP && hasnt REPAIR && are $NEWER $T'
refs $T $OTHER; lib 'm119_bracket_open "$C"'; t "A03: a hold of an earlier sitting: STOP, kept" eval '[ $RC = 1 ] && hasnt REPAIR && are $T $OTHER'
refs $CAND $T121; PREP=$T121 lib 'm119_bracket_open "$C"'; t "A03: the held commit carries a 121: STOP before any ref is changed" eval '[ $RC = 1 ] && has "121_fixture.sql" && are $CAND $T121'
refs $T none; bash -c 'export R1_LIB_ONLY=1; . "$0"; m119_lock "$1" > "$2/l1"; sleep 6 & echo $$ > "$2/pid"; wait' "$S/r1-m119-migrate.sh" "$C" "$W" 2> /dev/null & for _ in $(seq 50); do [ -s "$W/pid" ] && break; sleep 0.1; done
lib 'm119_lock "$C"'; t "A04: a second row 5a while the first runs: STOP" eval '[ $RC = 1 ] && has "another row 5a is still running"'
kill -9 "$(cat "$W/pid")"; sleep 0.3; lib 'm119_lock "$C"'; t "A04: the first was killed but its child is alive: still STOP" eval '[ $RC = 1 ] && has "another row 5a is still running"'
sleep 6; lib 'm119_lock "$C"'; t "A04: when the child has ended: free" eval '[ $RC = 0 ] && has "no other row 5a"'
rm -f "$C/.git/r1-m119.lock"; ln -s "$W/x" "$C/.git/r1-m119.lock"; lib 'm119_lock "$C"'; t "A04: a link in its place: STOP, nothing written through it" eval '[ $RC = 1 ] && has "is not a plain file" && [ ! -e "$W/x" ]'; rm "$C/.git/r1-m119.lock"
ord() { local a; a=$(sed -n '/^  '"$1"')$/,/;;$/p' "$S/r1-m119-migrate.sh"); [ "$(grep -nE 'm119_lock|r1_at_cand|m119_row' <<< "$a" | head -n 1 | grep -c m119_lock)" = 1 ] && [ "$(tail -n 1 <<< "$a" | grep -c "m119_row_$1")" = 1 ]; }
t "A04 A06: backup and apply take the lock before the first look, and the row is their last act" eval 'ord backup && ord apply'
stub='m119_inventory() { :; }; m119_apply() { M_RES="PASS fixture"; }; '
lib "$stub"'r1_at_cand() { :; }; m119_row_apply "$C" x x'; t "A06 control: RESULT is the last line" eval '[ $RC = 0 ] && [ "$(tail -n 1 <<< "$O")" = "M119 RESULT PASS fixture" ]'
lib "$stub"'r1_at_cand() { echo "STOP fixture"; return 1; }; m119_row_apply "$C" x x'; t "A06: the final checkout check fails: no RESULT, and it says that the database part had passed" eval '[ $RC = 1 ] && has "RECORD the database part had passed" && ! grep -q "^M119 RESULT" <<< "$O"'
MB=$(tr -d '\r' < "$RBK" | awk '/^# BLOCK m119-refs /{f=1} f&&/^```$/{exit} f'); man() { O=$(cd "$C" && PREP=$T bash -c "$MB" 2>&1); RC=$?; }
refs $CAND $T; man; t "A05: the RUNBOOK's manual repair restores an interrupted bracket" eval '[ -n "$MB" ] && are $T none'
for c in "$NEWER $T" "$CAND $OTHER" "$T none"; do refs $c; man; t "A05: ... and changes nothing at refs ${c:0:8}.. / $(cut -d' ' -f2 <<< "$c" | cut -c1-8)" eval '[ -n "$MB" ] && [ $RC != 0 ] && are $c'; done

refs $CAND $T; rm -f "$W/pid"; bash -c 'export R1_LIB_ONLY=1; . "$0"; m119_lock "$1" > "$2/l1"; sleep 5 & echo $$ > "$2/pid"; wait' "$S/r1-m119-migrate.sh" "$C" "$W" 2> /dev/null & for _ in $(seq 50); do [ -s "$W/pid" ] && break; sleep 0.1; done
man; t "R9 A04: the manual repair while a row 5a runs: STOP, both refs as they were" eval '[ $RC != 0 ] && has "REFS STOP: row 5a" && are $CAND $T'
kill -9 "$(cat "$W/pid")"; sleep 0.3; man; t "R9 A04: the row was killed but its child is alive: still STOP" eval '[ $RC != 0 ] && has "REFS STOP: row 5a" && are $CAND $T'
sleep 5; man; t "R9 A04: when the child has ended: repaired" eval '[ $RC = 0 ] && has "REFS RESTORED" && are $T none'
refs $CAND $T; rm -f "$C/.git/r1-m119.lock"; ln -s "$W/x" "$C/.git/r1-m119.lock"; man; t "R9 A04: a link in place of the lock: STOP, nothing written through it" eval '[ $RC != 0 ] && [ ! -e "$W/x" ] && are $CAND $T'; rm "$C/.git/r1-m119.lock"
sleep 1; (cd "$C" && PREP=$T bash -c "$MB" > "$W/mb.out" 2>&1); lib 'm119_lock "$C"'; t "R9 A04: the repair does not keep the lock afterwards" eval '[ $RC = 0 ]'

echo "[A10] the migration freeze"
B=$W/o.git; K=$W/k; git init -q --bare "$B"; for d in "$B/objects" ; do realpath "$(git -C "$REPO" rev-parse --git-common-dir | sed "s#^\.git#$REPO/.git#")/objects" > "$d/info/alternates"; echo "$C/.git/objects" >> "$d/info/alternates"; done
git -C "$B" update-ref refs/heads/main $T; git -C "$B" update-ref refs/heads/old "$CAND"; git clone -q --shared --no-checkout "$B" "$K"; git -C "$K" update-ref HEAD $T
rf() { O=$(bash "$S/r1-ready.sh" refs "$K" 2>&1); RC=$?; }; yes_() { [ $RC = 0 ] && has 'REFS RESULT PASS'; }; no_() { [ $RC = 1 ] && has 'REFS RESULT STOP' "$1"; }
rf; t "control: a clean origin" yes_
git -C "$B" update-ref refs/heads/x $T121; rf; t "a branch on origin that the clone has not fetched: STOP" no_ "not origin's as they are now"
git -C "$K" fetch -q --prune origin; rf; t "an unmerged branch with a 121 that collides with nothing: STOP" no_ 'frozen-number 121_fixture.sql at refs/remotes/origin/x'
git -C "$B" update-ref -d refs/heads/x; rf; t "a branch deleted on origin and still in the clone: STOP" no_ "not origin's as they are now"; git -C "$K" fetch -q --prune origin; rf; t "  ... after the fetch: PASS" yes_
git -C "$B" update-ref refs/heads/main $T121; git -C "$K" fetch -q origin; rf; t "a 121 merged to main: STOP" no_ 121_fixture.sql; git -C "$B" update-ref refs/heads/main $T; git -C "$K" fetch -q origin
git -C "$K" remote set-url origin "$W/no-such-origin.git"; rf; t "origin does not answer: STOP" no_ 'cannot list the branches of origin'; git -C "$K" remote set-url origin "$B"
mkdir "$W/gb"; printf '#!/bin/bash\ncase " $* " in *" %s "*) exit 128;; esac\nexec /usr/bin/git "$@"\n' for-each-ref > "$W/gb/git"; chmod +x "$W/gb/git"; PATH=$W/gb:$PATH rf; t "the clone's refs cannot be listed: STOP" no_ 'cannot list refs/remotes/origin'
sed -i 's/for-each-ref/ls-tree/' "$W/gb/git"; PATH=$W/gb:$PATH rf; t "a branch's migrations cannot be listed: STOP" no_ 'cannot list src/db/migrations'
rf; t "control again" yes_

echo "[A09] the record of a paused timer"
H=$W/home; mkdir -p "$H/afldb-r9-accept"; nm() { O=$(HOME=$H bash "$S/r1-next-morning.sh" "$@" 2>&1); RC=$?; }; F=$H/afldb-od16-pause-outstanding
fut=$(TZ=Australia/Melbourne date -d '+1 hour' '+%a %F %T %Z'); past=$(TZ=Australia/Melbourne date -d '-1 hour' '+%a %F %T %Z')
nm pause-check; t "none outstanding" eval '[ $RC = 0 ]'; nm pause-open 2027-01-05; t "opened before the pause" eval '[ $RC = 0 ] && [ -f "$F" ]'
nm pause-open 2027-01-05; t "a second pause while one is open: STOP" test $RC = 1; nm pause-check; t "closure: ESCALATE" eval '[ $RC = 1 ] && has ESCALATE'
nm preserve 2027-01-05; t "row N does not start" eval '[ $RC != 0 ] && has ESCALATE'
for l in 'OD16 PAUSED (stopped, still enabled; the update is not running)' "OD16 RUNNING next=$past" 'OD16 RUNNING next=' ''; do nm pause-close "$l"; t "not closed by '$l'" eval '[ $RC = 1 ] && [ -f "$F" ]'; done
nm pause-close "OD16 RUNNING next=$fut ran=never"; t "closed by a running timer with a next run ahead, and kept as a record" eval '[ $RC = 0 ] && [ ! -e "$F" ] && [ "$(ls "$F".closed-* | wc -l)" = 1 ]'; nm pause-check; t "none outstanding any more" test $RC = 0

echo "[R8-01] a failed update is not a completed one"
at() { TZ=Australia/Melbourne date -d "$1" '+%a %F %T %Z'; }; oh() { rm -f "$F" "$F".closed-*; nm pause-open 2027-01-05; }; held() { [ "$RC" = "$1" ] && [ -f "$F" ] && ! ls "$F".closed-* > /dev/null 2>&1; }
oh; nm pause-close 'OD16 STOP timer=active service=failed enabled=enabled'; t "the literal that r8 accepted no longer closes" held 1
r1=$(at '-50 minutes') n1=$(at '-5 minutes') r2=$(at '-4 minutes') n2=$(at '+56 minutes')
nm pause-close "OD16 FAILED next=$fut ran=$r1"; t "first failure, next run ahead: written down, outstanding" eval 'held 1 && has "PAUSE OUTSTANDING" && grep -q "^failed ran=" "$F"'
nm pause-check; t "  ... row N and closure still stop" eval '[ $RC = 1 ] && has ESCALATE'; nm preserve 2027-01-05; t "  ... preserve refuses" test $RC != 0
nm pause-close "OD16 FAILED next=$fut ran=$r1"; t "the same failure again: not a second one" eval 'held 1 && has "no later run"'; nm pause-close-failed DEC-0001 "OD16 FAILED next=$fut ran=$r1"; t "  ... also not with a decision" held 1
nm pause-close-failed DEC-0001 "OD16 FAILED next=$n2 ran=$r2"; t "a later failure, but the run that was announced is not due yet: refused" eval 'held 1 && has "no later run"'
two() { oh; printf 'failed ran=%s next=%s seen=x\n' "$(at '-50 minutes')" "$(at '-5 minutes')" >> "$F"; }   # first failure 50 minutes ago, announced run 5 minutes ago
two; nm pause-close "OD16 FAILED next=$n2 ran=$r2"; t "repeated failure without a decision: outstanding" eval 'held 1 && has "owner'"'"'s decision"'
nm pause-close-failed "x" "OD16 FAILED next=$n2 ran=$r2"; t "  ... with a malformed decision id: usage" held 2; nm pause-close-failed DEC-0001 "OD16 FAILED next=$n1 ran=$r2"; t "  ... next run in the past: outstanding" eval 'held 1 && has "not in the future"'
nm pause-close-failed DEC-0001 "OD16 FAILED next=$n2 ran=$(at '+10 minutes')"; t "  ... a failed run in the future: outstanding" held 1; nm pause-close-failed DEC-0001 "OD16 STOP the last update failed and the timer has no next run"; t "  ... no next run: outstanding" held 1
nm pause-close-failed DEC-0001 "OD16 FAILED next=$n2 ran=$r2"; t "repeated failure, later run, next run ahead, a decision: closed, and the record says why" eval '[ $RC = 0 ] && [ ! -e "$F" ] && grep -q "as=failed-twice decision=DEC-0001" "$F".closed-*'
two; nm pause-close "OD16 RUNNING next=$fut ran=$r1"; t "RUNNING after a failure, without a later run (reset-failed): outstanding" eval 'held 1 && has "no later run"'; nm pause-close "OD16 RUNNING next=$fut"; t "  ... and without its time" held 1; nm pause-close "OD16 RUNNING next=$fut ran=never"; t "  ... and with 'never'" held 1
nm pause-close-failed DEC-0001 "OD16 RUNNING next=$fut ran=$r2"; t "the exceptional form for a run that ended well: refused" held 1; nm pause-close "OD16 RUNNING next=$fut ran=$r2"; t "resumed: a later run ended well: closed" eval '[ $RC = 0 ] && [ ! -e "$F" ]'
for l in "OD16 FAILED next=$fut" "OD16 FAILED next= ran=$r1" "OD16 FAILED next=$fut ran=$r1; x" "x OD16 RUNNING next=$fut" "OD16 RUNNING next=$fut ran=soon" "OD16 RUNNING next=$fut" "OD16 RUNNING next=$fut ran=" "OD16 RUNNING next=$fut ran=$(at '+10 minutes')" "OD16 RUNNING next=$fut ran=Tue 2026-02-30 10:00:00 AEDT" "OD16 RUNNING next=Tue 2027-02-30 10:00:00 AEDT ran=$r1" "OD16 RUNNING next=Fri 2027-13-01 10:00:00 AEDT ran=$r1" "OD16 RUNNING next=$fut ran=Tue 2026-12-01 25:00:00 AEDT" "OD16 RUNNING next=$fut ran=Mon 2026-12-01 10:00:00 AEDT" "OD16 RUNNING next=Sun 2027-10-03 02:30:00 AEDT ran=$r1" "OD16 FAILED next=Tue 2027-02-30 10:00:00 AEDT ran=$r1" "OD16 FAILED next=$fut ran=Tue 2026-02-30 10:00:00 AEDT" $'OD16 RUNNING next='"$fut"$'\nx'; do oh; nm pause-close "$l"; t "malformed or impossible: '${l:0:92}': outstanding, nothing written" eval 'held 1 && ! grep -q "^failed" "$F"'; done
# C8 r11 (R10-04): the label must be right for the date, and instants are compared
sw() { case $1 in *AEDT) echo "${1%AEDT}AEST";; *) echo "${1%AEST}AEDT";; esac; }
for l in "OD16 RUNNING next=$(sw "$fut") ran=$r1" "OD16 RUNNING next=$fut ran=$(sw "$r1")" "OD16 RUNNING next=$fut ran=Wed 2026-01-14 07:00:00 AEST" "OD16 RUNNING next=$fut ran=Tue 2026-07-14 07:00:00 AEDT" "OD16 FAILED next=$fut ran=Wed 2026-01-14 07:00:00 AEST" "OD16 FAILED next=$(sw "$fut") ran=$r1"; do oh; nm pause-close "$l"; t "R10-04: the wrong season's label: '${l:0:92}': outstanding, nothing written" eval 'held 1 && has "AEST/AEDT is wrong" && ! grep -q "^failed" "$F"'; done
mkdir "$W/db"; printf '#!/bin/bash\n[ "$*" != +%%s ] || { echo "$FAKE"; exit 0; }\nexec %s "$@"\n' "$(command -v date)" > "$W/db/date"; chmod +x "$W/db/date"   # a clock for "now" only
rh() { FAKE=$(date -d '2027-04-04 04:00:00 +1000' +%s) PATH=$W/db:$PATH nm "$@"; }; NXR='next=Sun 2027-04-04 07:00:00 AEST'   # 4 April 2027: 02:00 to 03:00 happens twice, first as AEDT
rep() { oh; printf 'failed ran=%s next=%s seen=x\n' "$1" "Sun 2027-04-04 03:30:00 AEST" >> "$F"; }
rep 'Sun 2027-04-04 02:10:00 AEDT'; rh pause-close "OD16 RUNNING $NXR ran=Sun 2027-04-04 02:05:00 AEST"; t "R10-04: repeated hour: a run 55 minutes after the failure, with an earlier clock time: closes" eval '[ $RC = 0 ] && [ ! -e "$F" ]'
rep 'Sun 2027-04-04 02:05:00 AEST'; rh pause-close "OD16 RUNNING $NXR ran=Sun 2027-04-04 02:50:00 AEDT"; t "R10-04: ... a run 15 minutes BEFORE the failure, with a later clock time: outstanding" eval 'held 1 && has "no later run"'
rh pause-close-failed DEC-0001 "OD16 FAILED $NXR ran=Sun 2027-04-04 02:50:00 AEDT"; t "R10-04: ... and it is no second failure" eval 'held 1 && has "no later run"'
rep 'Sun 2027-04-04 02:10:00 AEDT'; rh pause-close-failed DEC-0001 "OD16 FAILED $NXR ran=Sun 2027-04-04 02:05:00 AEST"; t "R10-04: ... a true second failure in the second pass, with a decision: closed" eval '[ $RC = 0 ] && grep -q "as=failed-twice" "$F".closed-*'
oh; printf 'failed ran=%s next=%s seen=x\n' '2027-04-04 02:10:00' '2027-04-04 03:10:00' >> "$F"; nm pause-close "OD16 RUNNING next=$fut ran=$r1"; t "R10-04: a recorded failure without its zone cannot be judged: outstanding" eval 'held 1 && has "cannot be read"'
oh; nm pause-close "OD16 RUNNING next=$fut ran=$r1"; t "R9-08 control: the complete line with a past run closes" eval '[ $RC = 0 ] && [ ! -e "$F" ]'
oh; mkdir "$W/mb"; printf '#!/bin/bash\nkill -9 $PPID\n' > "$W/mb/mv"; chmod +x "$W/mb/mv"; PATH=$W/mb:$PATH nm pause-close "OD16 RUNNING next=$fut ran=never"; t "closing killed before its rename: outstanding" eval '[ -f "$F" ] && ! ls "$F".closed-* > /dev/null 2>&1'
O=$(env -i PATH="$PATH" HOME="$H" bash --norc "$S/r1-next-morning.sh" pause-check 2>&1); RC=$?; t "  ... another session of the same account sees it" eval '[ $RC = 1 ] && has ESCALATE'
O=$(env -i PATH="$PATH" HOME="$H" bash --norc "$S/r1-next-morning.sh" pause-close "OD16 RUNNING next=$fut ran=never" 2>&1); RC=$?; t "  ... and closes it" eval '[ $RC = 0 ] && [ ! -e "$F" ]'
MU=$(tr -d '\r' < "$RBK" | awk '/^# BLOCK od16-state /{f=1} f&&/^```$/{exit} f'); mkdir "$W/sb"; printf '#!/bin/bash\ncase "$*" in *NextElapse*) echo "$SN";; *ExecMainStart*) echo "$SR";; "is-active droplet-agent-update.timer") echo active;; "is-active droplet-agent-update.service") echo "$SS";; is-enabled*) echo enabled;; esac\n' > "$W/sb/systemctl"; chmod +x "$W/sb/systemctl"
osl() { SS=$1 SN=$2 SR=$3 PATH=$W/sb:$PATH bash -c "$MU"; }; oh; nm pause-close "$(osl failed "$fut" "$r1")"; t "the runbook's od16-state and pause-close speak the same line: a failure" eval 'held 1 && has "PAUSE OUTSTANDING"'; oh; nm pause-close "$(osl inactive "$fut" "$r1")"; t "  ... and a running timer" test $RC = 0
oh; nm pause-close "$(osl failed '' "$r1")"; t "  ... and no next run" held 1; rm -f "$F" "$F".closed-*

echo "[R8-05] the last moment of a decision"
mm() { TZ=Australia/Melbourne date -d "$1" '+%F %H:%M'; }; db() { nm decide-by "$@"; }
db "$(mm '-5 minutes')" "$(mm '+120 minutes')"; t "far from the window's end: 30 minutes after the failure" eval '[ $RC = 0 ] && has "DECIDE BY $(mm "+25 minutes")" "30 minutes after"'
db "$(mm '-5 minutes')" "$(mm '+30 minutes')"; t "near it: the latest safe start of a rollback comes first" eval '[ $RC = 0 ] && has "DECIDE BY $(mm "+15 minutes")" "latest safe start"'
db "$(mm '-5 minutes')" "$(mm '+120 minutes')" "$(mm '+10 minutes')"; t "an earlier hard deadline comes first" eval '[ $RC = 0 ] && has "DECIDE BY $(mm "+10 minutes")" "hard deadline"'
db "$(mm '-1 minutes')" "$(mm '+14 minutes')"; t "a failure inside the last 15 minutes: at once" eval '[ $RC = 3 ] && has "DECIDE NOW"'; db "$(mm '-1 minutes')" "$(mm '+15 minutes')"; t "exactly at the latest safe start: at once" test $RC = 3
db "$(mm '-31 minutes')" "$(mm '+120 minutes')"; t "30 minutes are over, the window is not: at once" test $RC = 3; db "$(mm '-31 minutes')" "$(mm '+120 minutes')" "$(mm '+60 minutes')"; t "a later hard deadline does not extend it" test $RC = 3
for a in "" "x|$(mm '+9 minutes')" "$(mm '+9 minutes')|$(mm '+99 minutes')" "2026-02-30 10:00|2026-12-31 10:00" "$(mm '-1 minutes')|"; do IFS='|' read -r a1 a2 <<< "$a"; db "$a1" "$a2"; t "malformed or in the future ('$a'): usage, no time given" eval '[ $RC = 2 ] && hasnt "DECIDE"'; done
echo "PART1 TEST RESULT $([ $NF = 0 ] && echo PASS || echo FAIL): $NP passed, $NF failed"; [ $NF = 0 ]
