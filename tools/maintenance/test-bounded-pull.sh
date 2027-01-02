#!/bin/bash
# test-bounded-pull.sh OLD NEW IMAGE: the pull with a synthetic source and a target of 200 MiB in memory, in one unprivileged container without network.
# OLD is an unbounded version that already writes receipts: git show 398fad96d:tools/maintenance/offhost-pull.sh
if [ "$1" != --inside ]; then
  [ $# = 3 ] || { sed -n 2,3p "$0" >&2; exit 2; }
  old=$(realpath -e -- "$1") && new=$(realpath -e -- "$2") && me=$(realpath -e -- "$0") && [ -f "$old" ] && [ -f "$new" ] && [ -f "$me" ] && [ "$(id -u)" != 0 ] || { echo "a file is missing, or this is root; nothing was started" >&2; exit 2; }
  # --mount refuses a source that does not exist; -v would make it on the host
  exec docker run --rm --pull=never --name "c29-bk-pull-$$" --label cycle=20261229 --read-only --network none --user "$(id -u):$(id -g)" --cap-drop ALL \
    --security-opt no-new-privileges --memory 1g --memory-swap 1g --cpus 2 --pids-limit 200 --tmpfs /dst:size=1m,mode=1777 --tmpfs "/dst/d:size=200m,mode=700,uid=$(id -u),gid=$(id -g)" --tmpfs /tmp:size=500m,mode=1777,exec \
    --mount type=bind,src=/usr,dst=/usr,readonly --mount type=bind,src=/etc/ld.so.cache,dst=/etc/ld.so.cache,readonly --mount type=bind,src=/etc/passwd,dst=/etc/passwd,readonly --mount type=bind,src=/etc/group,dst=/etc/group,readonly --mount type=bind,src=/etc/alternatives,dst=/etc/alternatives,readonly \
    --mount "type=bind,src=$old,dst=/old.sh,readonly" --mount "type=bind,src=$new,dst=/new.sh,readonly" --mount "type=bind,src=$me,dst=/test.sh,readonly" -e PATH=/usr/bin:/bin --entrypoint /usr/bin/bash "$3" /test.sh --inside
fi
# From here on only inside that container (C8 r11): this script is its first process, the target is a mount of its own in memory, there is no network, and nobody is root.
# On a host none of this holds, so nothing below can run there.
[ $$ = 1 ] && [ -e /.dockerenv ] && [ "$(id -u)" != 0 ] && [ "$(ls /sys/class/net)" = lo ] && [ "$(stat -f -c %T /dst/d)" = tmpfs ] && [ "$(stat -f -c %T /dst)" = tmpfs ] && [ "$(stat -f -c %T /tmp)" = tmpfs ] \
  && [ "$(stat -c %d /dst/d)" != "$(stat -c %d /dst)" ] && [ "$(realpath -e /dst/d)" = /dst/d ] || { echo "REFUSED: not inside the container of this test; nothing was done" >&2; exit 2; }
del() { # PATH...: removes exactly these files. Each must lie directly in a directory of the fixture, by its real path
  local p d; for p in "$@"; do
    [ -n "$p" ] && [ "$p" != "${p##*/}" ] && [ -n "${p##*/}" ] && d=$(realpath -e -- "${p%/*}") && [ "$d" = "${p%/*}" ] || { echo "FAIL del: refused '$p'"; exit 3; }
    case $d in /tmp|/tmp/src|/dst|/dst/d) ;; *) echo "FAIL del: '$p' is outside the fixture"; exit 3;; esac
    [ ! -d "$p" ] || [ -L "$p" ] || { echo "FAIL del: '$p' is a directory"; exit 3; }
    /usr/bin/rm -f -- "$p"; done; }
mine() { # PID [group]: a live process of this container that runs the script under test; with "group" also the leader of its own process group. PID 1 is this test and never a target
  [[ "${1:-}" =~ ^[1-9][0-9]*$ ]] && [ "$1" != 1 ] && [ "$1" != $$ ] && [[ " $(tr '\0' ' ' < "/proc/$1/cmdline" 2> /dev/null)" == *" $S "* ]] && [ "$(stat -c %u "/proc/$1")" = "$(id -u)" ] \
    && { [ "${2:-}" != group ] || [ "$(ps -o pgid= -p "$1" | tr -d ' ')" = "$1" ]; }; }
pass=0 fail=0
ok() { if [ "$2" = yes ]; then pass=$((pass + 1)); echo "PASS $1"; else fail=$((fail + 1)); echo "FAIL $1"; sed 's/^/     /' /tmp/out; fi; }
is() { "$@" > /dev/null 2>&1 && echo yes || echo no; }
mkdir /tmp/bin; REAL=/usr/bin/rsync
printf '#!/bin/bash\nhead -c 5 "${@: -1}" | grep -q PGDMP\n' > /tmp/bin/pg_restore       # a stand-in: checks the header only
printf '#!/bin/bash\nexec /usr/bin/rsync "$@" --bwlimit=${BW:-40m}\n' > /tmp/bin/rsync      # a link of 40 MB/s
chmod +x /tmp/bin/*; export PATH=/tmp/bin:$PATH
export AFLDB_OFFHOST_MAX_MIB=20 AFLDB_OFFHOST_TOTAL_MIB=100 AFLDB_OFFHOST_RESERVE_MIB=60
# /dst/d is the mount point itself; its lock and record lie beside it, as pull-volume.sh leaves them
rec() { echo "fsid=$(stat -f -c %i /dst/d)" > /dst/d.volume; }; : > /dst/d.lock; rec
fresh() { find /dst/d -xdev -mindepth 1 -delete; if [ -d /tmp/src ] && [ ! -L /tmp/src ]; then find /tmp/src -xdev -mindepth 1 -delete; else mkdir /tmp/src; fi; }   # literal paths; -delete follows no link
dump() { local f="/tmp/src/afldb_prod-$1.dump"; { printf PGDMP; head -c "$2" /dev/zero; } > "$f"; (cd /tmp/src && sha256sum "${f##*/}" > "$f.sha256"); }
pull() { AFLDB_OFFHOST_TEST_NOW=1798000000 bash "$S" /tmp/src/ /dst/d "$@" 3> /tmp/fd3 > /tmp/out 2>&1; rc=$?; used=$(($(du -sk /dst/d | cut -f1) / 1024)); }
one() { ls /dst/d/afldb_prod-20261201-022500.dump; }

for S in /old.sh /new.sh; do
  echo "== $S"; n=${S:1:3}
  fresh; dump 20261201-022500 5000000; pull
  ok "$n: an ordinary dump is received and verified, exit 0" "$([ $rc = 0 ] && grep -q '^RECEIVED afldb_prod-20261201-022500.dump' /tmp/fd3 && echo yes || echo no)"
  pull; ok "$n: a second pull changes nothing, exit 0" "$([ $rc = 0 ] && [ ! -s /tmp/fd3 ] && echo yes || echo no)"
done
S=/old.sh; fresh; for i in $(seq 10 25); do dump "202611$i-022500" 15000000; done; pull
ok "old: premise: sixteen files of 15 MB fill the target ($used MiB)" "$([ $used -ge 190 ] && echo yes || echo no)"
S=/new.sh
fresh; dump 20261201-022500 5000000; dump 20261202-022500 30000000; pull
ok "one file too large: not taken, reported, exit 1; the good one is there" "$([ $rc = 1 ] && grep -q '1 file(s) larger than' /tmp/out && one > /dev/null && [ ! -e /dst/d/afldb_prod-20261202-022500.dump ] && [ -e /dst/d/.verified-afldb_prod-20261201-022500.dump ] && echo yes || echo no)"
fresh; for i in $(seq 10 25); do dump "202611$i-022500" 15000000; done; pull
ok "many files: ended at the limit for the total, $used MiB of 100 (+ half a second), exit 1, no receipt" "$([ $rc = 1 ] && [ $used -le 100 ] && [ $used -ge 70 ] && [ ! -s /tmp/fd3 ] && grep -q 'ended at the limit' /tmp/out && echo yes || echo no)"
sleep 1; left=$(ps -C rsync -o stat= | grep -vc "^Z"); ok "one second later no rsync works on ($left)" "$([ "$left" = 0 ] && echo yes || echo no)"
pull; ok "the next pull transfers nothing until somebody makes room, exit 1" "$([ $rc = 1 ] && grep -q 'nothing was transferred' /tmp/out && echo yes || echo no)"
export AFLDB_OFFHOST_TOTAL_MIB=9000
fresh; for i in $(seq 10 25); do dump "202611$i-022500" 15000000; done; pull; free=$(($(df -Pk /dst/d | awk 'NR==2{print $4}') / 1024))
ok "many files: ended at the reserve, $free MiB left for a reserve of 60 (less one sample: half a second at 40 MB/s), exit 1" "$([ $rc = 1 ] && [ $free -ge 40 ] && grep -q 'ended at the limit' /tmp/out && echo yes || echo no)"
fresh; dump 20261201-022500 5000000; head -c 130000000 /dev/zero > /dst/d/other; AFLDB_OFFHOST_TOTAL_MIB=9000 pull; del /dst/d/other
ok "too little free space at the start: nothing is transferred, exit 1" "$([ $rc = 1 ] && grep -q 'nothing was transferred' /tmp/out && ! one 2> /dev/null && echo yes || echo no)"
export AFLDB_OFFHOST_TOTAL_MIB=100
fresh; (cd /tmp/src && seq -f '%05g.dump.sha256' 1 40000 | xargs touch); BW=0 AFLDB_OFFHOST_MAX_FILES=300 pull; files=$(find /dst/d | wc -l)
ok "40,000 empty files: ended at the limit for their number, $files arrived for a limit of 300 (+ half a second), exit 1" "$([ $rc = 1 ] && [ $files -gt 300 ] && [ $files -lt 30000 ] && grep -q 'ended at the limit' /tmp/out && echo yes || echo no)"
# The transfer above is cut off, and now and then that leaves a partial file in .pull-stage, which the next pull removes. It is always there here, and is not compared (C8 r13)
there() { find /dst/d -path /dst/d/.pull-stage -prune -o -print | LC_ALL=C sort; }; there > /tmp/there; mkdir -p -m 700 /dst/d/.pull-stage; : > /dst/d/.pull-stage/02144.dump.sha256.AbCdEf
AFLDB_OFFHOST_MAX_FILES=300 pull; ok "too many files at the start: nothing is transferred, what arrived before stays, a partial file of the cut transfer is removed, exit 1" "$([ $rc = 1 ] && grep -q 'nothing was transferred' /tmp/out && there | cmp -s - /tmp/there && [ ! -e /dst/d/.pull-stage ] && echo yes || echo no)"
working() { ps -C rsync -o stat= | grep -vc '^Z'; }
for sig in TERM KILL INT HUP; do for who in script watch group; do
  fresh; for i in $(seq 10 14); do dump "202611$i-022500" 15000000; done
  # setsid, and not bash's own &: a background job would ignore SIGINT
  AFLDB_OFFHOST_TEST_NOW=1798000000 BW=5m python3 -c 'import os,signal,sys; os.setpgid(0, 0); signal.signal(signal.SIGINT, signal.SIG_DFL); os.execvp("bash", ["bash", *sys.argv[1:]])' /new.sh /tmp/src/ /dst/d 3> /tmp/fd3 > /tmp/out 2>&1 & p=$!
  for _ in $(seq 100); do [ "$(working)" -ge 2 ] && break; sleep 0.1; done; sleep 0.5; before=$(working); target=$p; watch=$(ps -o pid=,args= --ppid $p | awk '/new.sh/{print $1; exit}'); case $who in watch) target=$watch;; group) target=-$p;; esac
  if mine $p group && { [ $who != watch ] || mine "$watch"; }; then kill -$sig -- "$target"; else ok "SIG$sig to the $who: the target is not a process of this test, no signal was sent" no; fi; sleep 2; after=$(working)
  if [ $sig$who = INTscript ]; then  # bash leaves the decision to the command it waits for: nothing ends, so the limits must still be there
    ok "SIGINT to the script alone: script, watch and transfer all go on ($after rsync processes)" "$([ $after -ge 2 ] && kill -0 $p && kill -0 $watch && echo yes || echo no)"
  else ok "SIG$sig to the $who during the transfer: $before rsync processes before, $after two seconds later, no receipt" "$([ $before -ge 2 ] && [ $after = 0 ] && [ ! -s /tmp/fd3 ] && echo yes || echo no)"; fi
  ! mine $p || kill -9 $p 2> /dev/null; wait $p 2> /dev/null; flock -w 20 /dst/d.lock true   # what is left of the killed run ends first
done; done
fresh
dump 20261201-022500 5000000
pull
b=afldb_prod-20261201-022500.dump
sha256sum "/dst/d/$b" > /tmp/previous
dump 20261202-022500 15000000
AFLDB_OFFHOST_SECONDS=1 BW=1m pull
ok "deadline ends transfer without receipt or partial" "$([ "$rc" = 1 ] && grep -q 'exit 124' /tmp/out && [ ! -s /tmp/fd3 ] && [ "$(find /dst/d -name '*20261202*' | wc -l)" = 0 ] && echo yes || echo no)"
pull
ok "restart verifies new dump and preserves previous backup" "$([ "$rc" = 0 ] && sha256sum -c /tmp/previous >/dev/null && [ -f "/dst/d/.verified-$b" ] && grep -q 'RECEIVED .*20261202' /tmp/fd3 && echo yes || echo no)"
mkdir /dst/d/.pull-stage
head -c 70000000 /dev/zero > /dst/d/.pull-stage/abandoned
pull
ok "reclaim interrupted staging files only" "$([ "$rc" = 0 ] && [ ! -e /dst/d/.pull-stage ] && sha256sum -c /tmp/previous >/dev/null && echo yes || echo no)"
dump 20261203-022500 50000
del /tmp/src/afldb_prod-20261203-022500.dump.sha256
pull
ok "missing sidecar refuses success" "$([ "$rc" = 1 ] && [ ! -s /tmp/fd3 ] && echo yes || echo no)"
fresh; dump 20261201-022500 5000000; pull; sum=$(sha256sum < "/dst/d/$b"); dump 20261202-022500 5000000
AFLDB_OFFHOST_FS_MIB=199 pull; ok "a filesystem larger than allowed is refused before anything happens, exit 1" "$([ $rc = 1 ] && grep -q 'is it mounted' /tmp/out && [ ! -s /tmp/fd3 ] && [ "$(sha256sum < "/dst/d/$b")" = "$sum" ] && [ "$(ls /dst/d/*.dump | wc -l)" = 1 ] && echo yes || echo no)"
AFLDB_OFFHOST_FS_MIB=200 pull; ok "one of exactly the allowed size is accepted" "$([ $rc = 0 ] && grep -q 'RECEIVED .*20261202' /tmp/fd3 && echo yes || echo no)"
fresh
cp /tmp/bin/rsync /tmp/rsync.real
fresh; dump 20261201-022500 5000000; AFLDB_OFFHOST_TEST_NOW=1798000000 bash "$S" /tmp/src/ /dst/d// 3> /tmp/fd3 > /tmp/out 2>&1; rc=$?; ok "a directory given with slashes at its end is the same directory" "$([ $rc = 0 ] && one > /dev/null && [ -e /dst/d/.verified-afldb_prod-20261201-022500.dump ] && echo yes || echo no)"
printf '#!/bin/bash\nhead -c 60000000 /dev/zero > /dst/d/grown || exit 11\n' > /tmp/bin/rsync
fresh; pull; size=$(stat -c %s /dst/d/grown)
ok "[simulated sender] a file that grows without end stops at the kernel's limit ($size bytes), exit 1" "$([ $rc = 1 ] && [ "$size" = 20971520 ] && echo yes || echo no)"
for v in 0 x -5 1.5 ''; do AFLDB_OFFHOST_MAX_MIB=$v bash /new.sh /tmp/src/ /dst/d > /tmp/out 2>&1; r=$?
  if [ -z "$v" ]; then ok "an empty setting means the default (then no room here: 1)" "$([ $r = 1 ] && echo yes || echo no)"; else ok "limit '$v' refused, exit 2" "$([ $r = 2 ] && echo yes || echo no)"; fi; done
fresh
S=/new.sh
dump 20261201-022500 5000000; quiet() { [ $rc = 1 ] && grep -q "$1" /tmp/out && [ ! -s /tmp/fd3 ] && [ "$(find /dst/d -mindepth 1 | wc -l)" = 0 ] && echo yes || echo no; }
echo fsid=0123456789abcdef > /dst/d.volume; pull; ok "a mounted filesystem that is not the recorded one is refused, exit 1" "$(quiet 'is not the one recorded')"
del /dst/d.volume; pull; ok "no record: refused" "$(quiet 'is not the one recorded')"; ln -s /tmp/x /dst/d.volume; echo "fsid=$(stat -f -c %i /dst/d)" > /tmp/x; pull; ok "a record that is a link: refused" "$(quiet 'is not the one recorded')"; del /dst/d.volume; rec
: > /dst/d.transition; pull; ok "an unfinished rollback: refused" "$(quiet 'is not finished')"; del /dst/d.transition
mv /dst/d.lock /dst/x; pull; ok "no lock file: refused" "$(quiet 'no volume was made')"; mv /dst/x /dst/d.lock
exec 7< /dst/d.lock; flock -n 7; pull; ok "the volume's own commands keep the pull out" "$(quiet 'lock unavailable')"; exec 7<&-
mkdir /dst/plain; : > /dst/plain.lock; echo "fsid=$(stat -f -c %i /dst/plain)" > /dst/plain.volume; AFLDB_OFFHOST_TEST_NOW=1798000000 bash $S /tmp/src/ /dst/plain 3> /tmp/fd3 > /tmp/out 2>&1; rc=$?
ok "an ordinary directory on a filesystem of 1 MiB, with a matching record: refused (review A16)" "$([ -z "$(ls -A /dst/plain)" ] && quiet 'is not a mount point')"
cp /tmp/rsync.real /tmp/bin/rsync; pull; ok "control: the same pull is accepted when all of it is in order" "$([ $rc = 0 ] && grep -q '^RECEIVED' /tmp/fd3 && echo yes || echo no)"; fresh
# C8 r11 (review R10-01): a marker never outlives its dump, wherever the retention is cut
X=afldb_prod-20261101-022500.dump; mkdir /tmp/cut
# Each stand-in counts one step per call, rm one per file (its files go one after the other), from the first call that concerns a marker. Before step CUT the whole
# run is killed: exactly the process group whose leader wrote its number to /tmp/cutpid, and only if it runs the script under test, leads its own group and session, and holds this stand-in
for x in mv sync rm; do cat > /tmp/cut/$x << 'STUB'
#!/bin/bash
case "$*" in *.verified-*|*.removing-*) : > /tmp/armed;; esac
die() { echo "FAIL stand-in: $1" >> /tmp/cutfail; exit 98; }
cut() { local g; g=$(cat /tmp/cutpid); [[ "$g" =~ ^[1-9][0-9]*$ ]] && [ "$g" != 1 ] || die "no recorded run"
  [ "$(ps -o pgid=,sid= -p "$g" | tr -s ' ' | sed 's/^ //')" = "$g $g" ] && [ "$(ps -o pgid= -p $$ | tr -d ' ')" = "$g" ] || die "$g is not the group of this run"
  [[ " $(tr '\0' ' ' < "/proc/$g/cmdline")" == *" /new.sh /tmp/src/ /dst/d "* ]] || die "$g does not run the script under test"
  kill -9 -- "-$g"; sleep 5; die "still alive"; }
step() { [ -e /tmp/armed ] || return 0; n=$(($(cat /tmp/cutn) + 1)); echo $n > /tmp/cutn; [ $n != "$CUT" ] || cut; }
if [ "${0##*/}" = rm ]; then for a in "$@"; do case $a in -*) ;; *) step; /usr/bin/rm -f -- "$a" || exit 1;; esac; done; else step; exec "/usr/bin/${0##*/}" "$@"; fi
STUB
chmod +x /tmp/cut/$x; done
marks() { # every marker names a dump that is there, whose own sidecar names it and has its hash
  local m x h n; for m in /dst/d/.verified-*; do [ -e "$m" ] || continue; x=${m##*/.verified-}; [ -f "/dst/d/$x" ] || { echo "marker without its dump: $x"; return 1; }
    read -r h n < "/dst/d/$x.sha256" && [ "$n" = "$x" ] && [ "$(sha256sum < "/dst/d/$x" | cut -d' ' -f1)" = "$h" ] || { echo "marker beside other bytes: $x"; return 1; }; done; }
three() { fresh; for i in 01 02 03; do dump "202611$i-022500" 500$i; pull; done; (cd /dst/d && sha256sum afldb_prod-20261102-022500.dump afldb_prod-20261103-022500.dump) > /tmp/genuine; }
genuine() { (cd /dst/d && sha256sum -c --quiet /tmp/genuine) > /dev/null 2>&1; }   # the two copies that no case may touch
other() { { printf PGDMP; head -c 70000 /dev/urandom; } > "/tmp/src/$X"; echo "$(printf '0%.0s' {1..64})  $X" > "/tmp/src/$X.sha256"; }   # a replacement of the same name that its own sidecar contradicts
nosrc() { del "/tmp/src/$X" "/tmp/src/$X.sha256"; }
k=0 bad=0; : > /tmp/loop; : > /tmp/cutfail
while :; do k=$((k + 1)); [ $k -lt 20 ] || { bad=1; break; }
  three; nosrc; del /tmp/armed; echo 0 > /tmp/cutn; export CUT=$k
  AFLDB_OFFHOST_TEST_NOW=1798000000 PATH=/tmp/cut:$PATH setsid -w bash -c 'echo $$ > /tmp/cutpid; exec bash "$0" /tmp/src/ /dst/d --keep 2' "$S" 3> /tmp/fd3 > /tmp/out 2>&1; rc=$?
  [ $rc != 0 ] || break
  [ $rc = 137 ] || { bad=1; echo "cut $k ended with $rc" >> /tmp/loop; }
  st=$(cd /dst/d && ls -A | grep -c 20261101); m=$(marks) || { bad=1; echo "cut $k: $m" >> /tmp/loop; }
  other; pull --keep 30; m=$(marks) || { bad=1; echo "cut $k, then a false replacement: $m (exit $rc)" >> /tmp/loop; }
  [ ! -e "/dst/d/.removing-$X" ] || { bad=1; echo "cut $k: the removal was not finished" >> /tmp/loop; }
  nosrc; pull --keep 2; m=$(marks) && [ $rc = 0 ] && [ "$(ls /dst/d/.verified-* | wc -l)" = 2 ] && [ ! -e "/dst/d/$X" ] || { bad=1; echo "cut $k: the next pull does not end in order (exit $rc) $m" >> /tmp/loop; }
  genuine || { bad=1; echo "cut $k: a genuine copy is gone or changed" >> /tmp/loop; }
  echo "INFO cut $k: $st name(s) of the oldest dump were left"
done; [ ! -s /tmp/cutfail ] || bad=1; cat /tmp/loop /tmp/cutfail > /tmp/out; unset CUT
ok "R10-01: retention killed before each of its $((k - 1)) steps: no marker without its dump, a false replacement is never taken as verified, the next pull finishes the removal, the genuine copies stay" "$([ $bad = 0 ] && [ $k -ge 4 ] && echo yes || echo no)"
three; pull --keep 2; ok "R10-01: without a cut: the oldest dump goes with its sidecar and marker, exit 0" "$([ $rc = 0 ] && [ "$(ls -A /dst/d | grep -c 20261101)" = 0 ] && marks > /dev/null && genuine && echo yes || echo no)"
three; del "/dst/d/$X" "/dst/d/$X.sha256"; nosrc; other; pull; ok "R10-01: a marker that an earlier version left, and a false replacement arrives: set aside, reported, the replacement is quarantined, exit 1" "$([ $rc = 1 ] && grep -q 'ALERT: .* is gone but its verification marker' /tmp/out && [ ! -e "/dst/d/.verified-$X" ] && [ -e "/dst/d/quarantine/$X" ] && ls /dst/d/quarantine/orphan-*-verified-"$X" > /dev/null 2>&1 && genuine && echo yes || echo no)"
three; del "/dst/d/$X" "/dst/d/$X.sha256"; pull; r1=$rc; pull; ok "R10-01: ... and a true replacement: verified anew in the same run (exit 1 for the finding), then exit 0" "$([ $r1 = 1 ] && [ $rc = 0 ] && [ -e "/dst/d/.verified-$X" ] && marks > /dev/null && genuine && echo yes || echo no)"
three; mv "/dst/d/.verified-$X" "/dst/d/.removing-$X"; echo test > /dst/d/.retention-hold; pull --keep 2; ok "R10-01: under a retention hold an unfinished removal deletes nothing and gives no new marker" "$([ $rc = 1 ] && [ -e "/dst/d/$X" ] && [ -e "/dst/d/.removing-$X" ] && [ ! -e "/dst/d/.verified-$X" ] && genuine && echo yes || echo no)"
del /dst/d/.retention-hold; nosrc; pull --keep 30; ok "R10-01: ... and after the hold it is finished" "$([ $rc = 0 ] && [ "$(ls -A /dst/d | grep -c 20261101)" = 0 ] && genuine && echo yes || echo no)"
three; : > "/dst/d/.removing-$X"; pull; ok "R10-01: a copy that was verified again since is kept" "$([ $rc = 0 ] && [ -e "/dst/d/$X" ] && [ -e "/dst/d/.verified-$X" ] && [ ! -e "/dst/d/.removing-$X" ] && echo yes || echo no)"
three; : > /dst/d/.removing-notadump; pull; ok "R10-01: a note with a name that no pull writes removes nothing, exit 1" "$([ $rc = 1 ] && [ -e /dst/d/.removing-notadump ] && grep -q 'could not be finished' /tmp/out && genuine && echo yes || echo no)"
fresh; dump 20261102-022500 50000; other; : > "/tmp/src/.verified-$X"; : > /tmp/src/.removing-afldb_prod-20261102-022500.dump; pull; r1=$rc; pull; ok "own finding: markers that the SOURCE sends are not taken, its false dump is quarantined, its other dump stays" "$([ $r1 = 1 ] && [ ! -e "/dst/d/.verified-$X" ] && [ ! -e "/dst/d/$X" ] && [ -e "/dst/d/quarantine/$X" ] && [ -e /dst/d/afldb_prod-20261102-022500.dump ] && [ ! -e /dst/d/.removing-afldb_prod-20261102-022500.dump ] && echo yes || echo no)"
# C8 r12 (review R11-01): an excessive batch stays protected, whatever else goes wrong in its run, and wherever that run is cut
H=/dst/d/.retention-hold; G="afldb_prod-20261101-022500.dump afldb_prod-20261102-022500.dump afldb_prod-20261103-022500.dump"
kept() { local x; for x in $G; do [ -f "/dst/d/$x" ] && [ -e "/dst/d/.verified-$x" ] || { echo "gone: $x"; return 1; }; done; (cd /dst/d && sha256sum -c --quiet /tmp/genuine3) 2>&1; }   # all three genuine copies, whole, with their markers
base() { three; (cd /dst/d && sha256sum $G) > /tmp/genuine3; }
flood() { local i; for i in "$@"; do dump "202612$i-022500" "600$i"; done; }
listed() { local i; for i in "$@"; do grep -qx "afldb_prod-202612$i-022500.dump" $H || { echo "not in the hold: $i"; return 1; }; done; }
later() { # LABEL DAYS...: two more pulls that only keep two copies: refused both times, everything still there, the whole batch in the hold
  local l=$1 a b; shift; pull --keep 2; a=$rc; pull --keep 2; b=$rc; ok "$l" "$([ $a$b = 11 ] && [ -e $H ] && kept && listed "$@" && grep -q 'retention hold in force' /tmp/out && echo yes || echo no)"; }
base; flood 01 02 03 04 05; pull --keep 2; ok "R11-01: control: five new dumps alone: hold, nothing deleted, exit 1" "$([ $rc = 1 ] && [ -e $H ] && kept && echo yes || echo no)"; later "R11-01: ... and the next pulls keep everything" 01 02 03 04 05
base; flood 01 02 03 04 05; : > /dst/d/.verified-afldb_prod-20250101-022500.dump; pull --keep 2; ok "R11-01: five new dumps and an orphaned marker in one run: the hold is there, exit 1" "$([ $rc = 1 ] && grep -q 'is gone but its verification marker' /tmp/out && [ -e $H ] && kept && echo yes || echo no)"
later "R11-01: ... the next clean pulls delete nothing and keep the hold (orphan)" 01 02 03 04 05
base; flood 01 02 03 04 05; dump 20261206-022500 60000; mv /tmp/src/afldb_prod-20261206-022500.dump.sha256 /tmp/late; pull --keep 2; ok "R11-01: five new dumps and a pending sidecar in one run: the hold is there, exit 1" "$([ $rc = 1 ] && grep -q 'pending (no sidecar yet)' /tmp/out && [ -e $H ] && kept && echo yes || echo no)"
mv /tmp/late /tmp/src/afldb_prod-20261206-022500.dump.sha256; later "R11-01: ... the sidecar arrives: the next clean pulls delete nothing and keep the hold (pending)" 01 02 03 04 05 06
base; flood 01 02 03 04 05; dump 20261206-022500 60000; echo "$(printf '0%.0s' {1..64})  afldb_prod-20261206-022500.dump" > /tmp/src/afldb_prod-20261206-022500.dump.sha256; pull --keep 2; ok "R11-01: five new dumps and a failed verification in one run: the hold is there, exit 1" "$([ $rc = 1 ] && grep -q 'FAILED verification' /tmp/out && [ -e $H ] && kept && echo yes || echo no)"
del /tmp/src/afldb_prod-20261206-022500.dump /tmp/src/afldb_prod-20261206-022500.dump.sha256; later "R11-01: ... the next clean pulls delete nothing and keep the hold (failed verification)" 01 02 03 04 05
base; flood 01 02; dump 20261203-022500 60000; mv /tmp/src/afldb_prod-20261203-022500.dump.sha256 /tmp/late; pull --keep 2; r1=$rc; flood 04 05; pull --keep 2; r2=$rc; mv /tmp/late /tmp/src/afldb_prod-20261203-022500.dump.sha256
ok "R11-01: two runs that fail, each below the limit: exit 1 twice, nothing deleted" "$([ $r1$r2 = 11 ] && kept && echo yes || echo no)"; later "R11-01: ... together they are above it: the next clean pulls delete nothing (several failed runs)" 01 02 03 04 05
# the run is cut before each of its steps, so also after enough markers exist and before anything else
k=0 bad=0; : > /tmp/loop; : > /tmp/cutfail
while :; do k=$((k + 1)); [ $k -lt 90 ] || { bad=1; break; }
  base; flood 01 02 03 04 05; : > /tmp/armed; echo 0 > /tmp/cutn; export CUT=$k
  AFLDB_OFFHOST_TEST_NOW=1798000000 PATH=/tmp/cut:$PATH setsid -w bash -c 'echo $$ > /tmp/cutpid; exec bash "$0" /tmp/src/ /dst/d --keep 2' "$S" 3> /tmp/fd3 > /tmp/out 2>&1; rc=$?
  [ $rc = 137 ] || break
  n=$(ls /dst/d/.verified-afldb_prod-202612* 2> /dev/null | wc -l); h=$([ -e $H ] && echo hold || echo none); [ "$n" -le 3 ] || [ $h = hold ] || { bad=1; echo "cut $k: $n new markers and no hold" >> /tmp/loop; }
  pull --keep 2; r1=$rc; pull --keep 2; m=$(kept; [ -e $H ] || echo "no hold"; [ ! -e $H ] || listed 01 02 03 04 05); [ -z "$m" ] && [ $r1$rc = 11 ] || { bad=1; echo "cut $k ($n new markers, $h): the next pulls ended with $r1 $rc: $m" | tr '\n' ' ' >> /tmp/loop; echo >> /tmp/loop; }
done; unset CUT; [ ! -s /tmp/cutfail ] || bad=1; echo "INFO $((k - 1)) cuts; the run without one ended with $rc"; cat /tmp/loop /tmp/cutfail > /tmp/out
ok "R11-01: an excessive run cut before each of its steps: the next pulls delete nothing, and the hold names the whole batch" "$([ $bad = 0 ] && [ $rc = 1 ] && [ $k -gt 6 ] && echo yes || echo no)"
base; flood 01 02 03 04 05; pull --keep 2; for i in 01 02 03 04 05; do del "/tmp/src/afldb_prod-202612$i-022500.dump" "/tmp/src/afldb_prod-202612$i-022500.dump.sha256" "/dst/d/afldb_prod-202612$i-022500.dump" "/dst/d/afldb_prod-202612$i-022500.dump.sha256" "/dst/d/.verified-afldb_prod-202612$i-022500.dump"; done
pull --keep 2; r1=$rc; del $H; flood 11; pull --keep 4; r2=$rc; nosrc; pull --keep 3; ok "R11-01: only the operator ends it: refused before, and after the batch and the hold are gone normal retention again (exit 1 0 0)" "$([ $r1$r2$rc = 100 ] && [ ! -e $H ] && [ ! -e /dst/d/.retention-batch ] && [ "$(ls /dst/d/*.dump | wc -l)" = 3 ] && [ ! -e "/dst/d/$X" ] && genuine && echo yes || echo no)"
base; flood 01 02; dump 20261203-022500 60000; mv /tmp/src/afldb_prod-20261203-022500.dump.sha256 /tmp/late; pull --keep 5; r1=$rc; mv /tmp/late /tmp/src/afldb_prod-20261203-022500.dump.sha256; nosrc; pull --keep 5; ok "R11-01: control: three new dumps over a failed run and a good one: no hold, normal retention, no note left" "$([ $r1$rc = 10 ] && [ ! -e $H ] && [ ! -e /dst/d/.retention-batch ] && [ ! -e "/dst/d/$X" ] && genuine && echo yes || echo no)"
fresh; flood 01 02 03 04 05 06; pull; ok "R11-01: control: the first pull into an empty directory may verify six" "$([ $rc = 0 ] && [ ! -e $H ] && [ ! -e /dst/d/.retention-batch ] && echo yes || echo no)"
base; flood 01 02 03 04 05; mkdir $H; pull --keep 2; ok "R11-01: the hold cannot be written: no marker above the limit, nothing deleted, exit 1" "$([ $rc = 1 ] && kept && [ "$(ls /dst/d/.verified-afldb_prod-202612* 2> /dev/null | wc -l)" -le 3 ] && ! grep -q 'retention: removed' /tmp/out && echo yes || echo no)"; rmdir $H
pull --keep 2; ok "R11-01: ... and when it can be written again, it is" "$([ $rc = 1 ] && [ -f $H ] && kept && listed 01 02 03 04 05 && echo yes || echo no)"
# C8 r13 (review R12-01): what decides about the retention is read with outside commands. Each of those calls fails here in turn, in three ways: "fail" nothing and exit 1, "half" half of
# the lines and exit 1, "short" half of the lines and exit 0. The same stand-ins serve the earlier scripts: they stand for every command that one of them reads this with
mkdir /tmp/flt; for x in find sort cat stat ls; do cat > /tmp/flt/$x << 'STUB'
#!/bin/bash
c=${0##*/} hit=
case "$c $*" in "find /dst/d "*" -name .* "*|"ls "*"/dst/d/.verified-"*|"cat "*"/dst/d/.retention-batch"|"stat "*"/dst/d/.retention-batch"|"cat "*"/dst/d/.retention-hold"|"stat "*"/dst/d/.retention-hold"|"sort -u") hit=1;; esac
[ -n "$hit" ] && [ "$c" = "$FLTC" ] || exec "/usr/bin/$c" "$@"
n=$(($(< /tmp/fltn) + 1)); echo $n > /tmp/fltn; [ $n = "$FLTN" ] || exec "/usr/bin/$c" "$@"
: > /tmp/flthit; [ "$FLTM" != fail ] || exit 1
mapfile -t l < <("/usr/bin/$c" "$@" 2> /dev/null); for ((i = 0; i < ${#l[@]} / 2; i++)); do printf '%s\n' "${l[i]}"; done; [ "$FLTM" = short ]
STUB
chmod +x /tmp/flt/$x; done
faults() { # LABEL PREPARE CHECK: for every command, every call of it and every way to fail: PREPARE, the pull with that one fault, CHECK (prints what is wrong; $rc is that pull's exit code)
  local l=$1 prep=$2 check=$3 c n m x total=0 bad=0; : > /tmp/loop
  for c in find sort cat stat ls; do for m in fail half short; do for n in $(seq 20); do
    $prep; echo 0 > /tmp/fltn; del /tmp/flthit; FLTC=$c FLTM=$m FLTN=$n PATH=/tmp/flt:$PATH pull --keep 2
    [ -e /tmp/flthit ] || break; total=$((total + 1)); [ $n -lt 20 ] || bad=1
    x=$($check) || { bad=1; echo "$c, call $n, $m (exit $rc): $x" | tr '\n' ' ' >> /tmp/loop; echo >> /tmp/loop; }
  done; done; done; cp /tmp/loop /tmp/out; echo "INFO $total faults"; ok "$l ($total faults)" "$([ $bad = 0 ] && [ $total -ge 3 ] && echo yes || echo no)"; }
after() { # the faulted pull deleted nothing and did not end well; two clean pulls after it delete nothing either, and the hold names the whole batch
  local r=$rc a b m; m=$(kept); pull --keep 2; a=$rc; pull --keep 2; b=$rc; m="$m$(kept; [ -e $H ] && listed 01 02 03 04 05 || echo "no whole hold")"; [ -z "$m" ] && [ $r$a$b = 111 ] || { echo "then $a $b: $m"; return 1; }; }
pb() { base; flood 01 02; dump 20261203-022500 60000; mv /tmp/src/afldb_prod-20261203-022500.dump.sha256 /tmp/late; pull --keep 2; flood 04 05; mv /tmp/late /tmp/src/afldb_prod-20261203-022500.dump.sha256; }   # two verified in a failed run, three more now
pn() { base; flood 01 02 03 04 05; }
pr() { three; nosrc; }
ph() { pn; pull --keep 2; flood 06; }
ah() { after && listed 06; }
cr() { local m; genuine || { echo "a copy that had to stay is gone"; return 1; }; pull --keep 2; m=$(marks) && genuine && [ $rc = 0 ] && [ ! -e "/dst/d/$X" ] && [ ! -e $H ] || { echo "then $rc: $m"; return 1; }; }
faults "R12-01: the batch of an earlier failed run cannot be read, or not completely: nothing is deleted, then or by the next clean pulls, and the hold names the whole batch" pb after
faults "R12-01: the earlier markers cannot be counted, or not completely: an excessive batch is not taken for a first pull; the next clean pulls delete nothing" pn after
faults "R12-01: the list of an earlier hold cannot be read, or not completely, when another dump joins it: no name is lost from it, nothing is deleted" ph ah
faults "R12-01: control: ordinary retention with the same faults: only the oldest copy ever goes, and the next clean pull ends in order" pr cr
note() { # LABEL FORMAT [ARGUMENT...]: the note of the earlier run is damaged: every pull stops before it transfers or deletes anything, until the operator has looked
  local l=$1 a b m; shift; pb; printf "$@" > /dst/d/.retention-batch; pull --keep 2; a=$rc; grep -q 'cannot be read completely' /tmp/out || a=x; pull --keep 2; b=$rc; m=$(kept); ok "R12-01: the note $l: both pulls stop, nothing is transferred or deleted" "$([ -z "$m" ] && [ $a$b = 11 ] && [ ! -e /dst/d/afldb_prod-20261204-022500.dump ] && echo yes || echo no)"
  pull --keep 2; [ -e /dst/d/.retention-batch ] || echo "INFO ... and that pull removed the note"; }
n1=afldb_prod-20261201-022500.dump n2=afldb_prod-20261202-022500.dump
note "is empty" ''; note "ends within its second name" '%s\n%s' $n1 ${n2%00.dump}; note "has lost the end of its last line" '%s\n%s' $n1 $n2; note "holds a line that no pull writes" '%s\nx\n%s\n' $n1 $n2; note "holds a zero byte" '%s\n\0%s\n' $n1 $n2
pb; pull --keep 2; ok "R12-01: control: the whole note: hold, and all five named" "$([ $rc = 1 ] && kept && listed 01 02 03 04 05 && echo yes || echo no)"
base; flood 01; for v in 0 x -5 1.5 010 '3 ' 999999999 99999999999999999999; do AFLDB_OFFHOST_MAX_NEW=$v pull --keep 2
  ok "R12-01: AFLDB_OFFHOST_MAX_NEW='$v' refused, exit 2, before anything happens" "$([ $rc = 2 ] && kept && [ ! -e /dst/d/$n1 ] && echo yes || echo no)"; [ $rc = 2 ] || { base; flood 01; }; done
base; flood 01 02; AFLDB_OFFHOST_MAX_NEW=1 pull --keep 2; ok "R12-01: control: a valid one counts: two new dumps with a limit of 1: hold" "$([ $rc = 1 ] && [ -e $H ] && kept && echo yes || echo no)"
base; flood 01 02 03 04; AFLDB_OFFHOST_MAX_NEW= pull --keep 2; ok "R12-01: control: an empty one means 3: four new dumps: hold" "$([ $rc = 1 ] && [ -e $H ] && kept && echo yes || echo no)"
fresh
exec 8</dst/d
flock -n 8 || exit 2
  pull
  ok "concurrent run refused" "$([ "$rc" = 1 ] && grep -q 'lock unavailable' /tmp/out && echo yes || echo no)"
exec 8<&-
echo "passed $pass, failed $fail"; [ $fail = 0 ]
