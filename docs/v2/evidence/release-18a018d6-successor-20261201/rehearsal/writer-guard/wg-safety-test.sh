#!/usr/bin/env bash
# wg-safety-test.sh WS (C8 r7): the harness's own limits, shown to refuse, before any rehearsal uses them. Every refused target is a harmless file this test made.
WS=${1:?WS}; D=$(cd "$(dirname "$0")" && pwd); . "$D/wg-safe.sh"; PORT=$(cat "$WS/port"); DB=afldb_v2_wg_test; new_run
NP=0; NF=0; t() { local d=$1; shift; if "$@"; then NP=$((NP+1)); echo "WGS PASS $d"; else NF=$((NF+1)); echo "WGS FAIL $d"; fi; }
no() { ! ( "$@" ) > /dev/null 2>&1; }   # the call ends the (sub)shell with a refusal
keep=$WS/keep-me; echo x > "$keep"; mkdir "$RUN/d"; echo x > "$RUN/f"; echo x > "$RUN/d/g"; ln -s "$keep" "$RUN/l"; ln -s "$WS" "$RUN/up"
t "safe_rm removes a file of this run" bash -c '. "$1"; WS=$2 RUN=$3; safe_rm "$RUN/f" && [ ! -e "$RUN/f" ]' _ "$D/wg-safe.sh" "$WS" "$RUN"
t "refused: no argument" no safe_rm; t "refused: an empty path" no safe_rm ""; t "refused: a relative path" no safe_rm f; t "refused: a directory" no safe_rm "$RUN/d"
t "refused: a path with .." no safe_rm "$RUN/d/../../keep-me"; t "refused: outside the run" no safe_rm "$keep"; t "refused: a symbolic link" no safe_rm "$RUN/l"; t "refused: through a linked directory" no safe_rm "$RUN/up/keep-me"
t "refused: RUN empty" no eval 'RUN=; safe_rm /x.txt'; t "refused: RUN somewhere else" no eval 'RUN=/tmp; safe_rm /tmp/x'
for w in "" / /tmp /mnt/ssd /mnt/ssd/afldb /mnt/ssd/afldb-wg-20261230a/../x; do t "refused: WS='$w'" no eval "WS='$w'; ws_ok"; done
t "nothing outside was touched" test -f "$keep" -a -f "$RUN/d/g" -a -L "$RUN/l"
sleep 300 & p=$!; s=$(pstart $p)
t "a process with another start time is not ended" no end_pid $p $((s+1)) sleep $$; t "another name: not ended" no end_pid $p "$s" psql $$; t "another parent: not ended" no end_pid $p "$s" sleep 1; t "  ... it lives" own_pid $p "$s" sleep $$
end_pid $p "$s" sleep $$; wait $p 2> /dev/null; t "the exact process is ended" test ! -e /proc/$p
t "db_ok accepts the disposable cluster" bash -c '. "$1"; WS=$2; db_ok' _ "$D/wg-safe.sh" "$WS"
f() { local n=$1 v=$2 o; o=$(cat "$WS/$n"); echo "$v" > "$WS/$n"; no db_ok; local r=$?; echo "$o" > "$WS/$n"; return $r; }
t "db_ok refuses another port (5432)" f port 5432; t "db_ok refuses a port in range with no server" f port 55999; t "db_ok refuses another system identifier" f sysid 1; t "db_ok refuses another marker" f .wg-fixture 00000000000000000000000000000000
t "db_ok accepts it again" bash -c '. "$1"; WS=$2; db_ok' _ "$D/wg-safe.sh" "$WS"
t "a write to a database outside the list is refused" no eval 'DBX=template1; su_w -c "SELECT 1"'; t "the read route cannot write" no su_ -c "CREATE TABLE wg_x (i int)"
SPID=1 SSTART=x SNAME=psql SROLE=afldb_import; t "a session without this run's name is not ended" no end_session; SNAME=wg-aaaaaaaa-1; t "a session that does not match exactly is not ended" no end_session
echo "WGS RESULT safety: $NP passed, $NF failed"; [ $NF = 0 ]
