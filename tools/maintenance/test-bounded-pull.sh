#!/bin/bash
# test-bounded-pull.sh OLD NEW IMAGE: the pull with a synthetic source and a target of 200 MiB in memory, in one unprivileged container without network.
# OLD is an unbounded version that already writes receipts: git show 398fad96d:tools/maintenance/offhost-pull.sh
if [ "$1" != --inside ]; then
  old=$(realpath "$1"); new=$(realpath "$2"); me=$(realpath "$0")
  exec docker run --rm --pull=never --name "c29-bk-pull-$$" --label cycle=20261229 --read-only --network none --user "$(id -u):$(id -g)" --cap-drop ALL \
    --security-opt no-new-privileges --memory 1g --memory-swap 1g --cpus 2 --pids-limit 200 --tmpfs /dst:size=1m,mode=1777 --tmpfs "/dst/d:size=200m,mode=700,uid=$(id -u),gid=$(id -g)" --tmpfs /tmp:size=500m,mode=1777,exec \
    -v /usr:/usr:ro -v /etc/ld.so.cache:/etc/ld.so.cache:ro -v /etc/passwd:/etc/passwd:ro -v /etc/group:/etc/group:ro -v /etc/alternatives:/etc/alternatives:ro \
    -v "$old:/old.sh:ro" -v "$new:/new.sh:ro" -v "$me:/test.sh:ro" -e PATH=/usr/bin:/bin --entrypoint /usr/bin/bash "$3" /test.sh --inside
fi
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
fresh() { rm -rf /tmp/src; find /dst/d -mindepth 1 -delete; mkdir /tmp/src; }
dump() { local f="/tmp/src/afldb_prod-$1.dump"; { printf PGDMP; head -c "$2" /dev/zero; } > "$f"; (cd /tmp/src && sha256sum "${f##*/}" > "$f.sha256"); }
pull() { AFLDB_OFFHOST_TEST_NOW=1798000000 bash "$S" /tmp/src/ /dst/d 3> /tmp/fd3 > /tmp/out 2>&1; rc=$?; used=$(($(du -sk /dst/d | cut -f1) / 1024)); }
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
fresh; dump 20261201-022500 5000000; head -c 130000000 /dev/zero > /dst/d/other; AFLDB_OFFHOST_TOTAL_MIB=9000 pull; rm /dst/d/other
ok "too little free space at the start: nothing is transferred, exit 1" "$([ $rc = 1 ] && grep -q 'nothing was transferred' /tmp/out && ! one 2> /dev/null && echo yes || echo no)"
export AFLDB_OFFHOST_TOTAL_MIB=100
fresh; (cd /tmp/src && seq -f '%05g.dump.sha256' 1 40000 | xargs touch); BW=0 AFLDB_OFFHOST_MAX_FILES=300 pull; files=$(find /dst/d | wc -l)
ok "40,000 empty files: ended at the limit for their number, $files arrived for a limit of 300 (+ half a second), exit 1" "$([ $rc = 1 ] && [ $files -gt 300 ] && [ $files -lt 30000 ] && grep -q 'ended at the limit' /tmp/out && echo yes || echo no)"
AFLDB_OFFHOST_MAX_FILES=300 pull; ok "too many files at the start: nothing is transferred, exit 1" "$([ $rc = 1 ] && grep -q 'nothing was transferred' /tmp/out && [ "$(find /dst/d | wc -l)" = $files ] && echo yes || echo no)"
working() { ps -C rsync -o stat= | grep -vc '^Z'; }
for sig in TERM KILL INT HUP; do for who in script watch group; do
  fresh; for i in $(seq 10 14); do dump "202611$i-022500" 15000000; done
  # setsid, and not bash's own &: a background job would ignore SIGINT
  AFLDB_OFFHOST_TEST_NOW=1798000000 BW=5m python3 -c 'import os,signal,sys; os.setpgid(0, 0); signal.signal(signal.SIGINT, signal.SIG_DFL); os.execvp("bash", ["bash", *sys.argv[1:]])' /new.sh /tmp/src/ /dst/d 3> /tmp/fd3 > /tmp/out 2>&1 & p=$!
  for _ in $(seq 100); do [ "$(working)" -ge 2 ] && break; sleep 0.1; done; sleep 0.5; before=$(working); target=$p; watch=$(ps -o pid=,args= --ppid $p | awk '/new.sh/{print $1; exit}'); case $who in watch) target=$watch;; group) target=-$p;; esac
  kill -$sig -- "$target"; sleep 2; after=$(working)
  if [ $sig$who = INTscript ]; then  # bash leaves the decision to the command it waits for: nothing ends, so the limits must still be there
    ok "SIGINT to the script alone: script, watch and transfer all go on ($after rsync processes)" "$([ $after -ge 2 ] && kill -0 $p && kill -0 $watch && echo yes || echo no)"
  else ok "SIG$sig to the $who during the transfer: $before rsync processes before, $after two seconds later, no receipt" "$([ $before -ge 2 ] && [ $after = 0 ] && [ ! -s /tmp/fd3 ] && echo yes || echo no)"; fi
  kill -9 $p 2> /dev/null; wait $p 2> /dev/null; flock -w 20 /dst/d.lock true   # what is left of the killed run ends first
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
rm /tmp/src/*20261203*.sha256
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
rm /dst/d.volume; pull; ok "no record: refused" "$(quiet 'is not the one recorded')"; ln -s /tmp/x /dst/d.volume; echo "fsid=$(stat -f -c %i /dst/d)" > /tmp/x; pull; ok "a record that is a link: refused" "$(quiet 'is not the one recorded')"; rm /dst/d.volume; rec
: > /dst/d.transition; pull; ok "an unfinished rollback: refused" "$(quiet 'is not finished')"; rm /dst/d.transition
mv /dst/d.lock /dst/x; pull; ok "no lock file: refused" "$(quiet 'no volume was made')"; mv /dst/x /dst/d.lock
exec 7< /dst/d.lock; flock -n 7; pull; ok "the volume's own commands keep the pull out" "$(quiet 'lock unavailable')"; exec 7<&-
mkdir /dst/plain; : > /dst/plain.lock; echo "fsid=$(stat -f -c %i /dst/plain)" > /dst/plain.volume; AFLDB_OFFHOST_TEST_NOW=1798000000 bash $S /tmp/src/ /dst/plain 3> /tmp/fd3 > /tmp/out 2>&1; rc=$?
ok "an ordinary directory on a filesystem of 1 MiB, with a matching record: refused (review A16)" "$([ -z "$(ls -A /dst/plain)" ] && quiet 'is not a mount point')"
cp /tmp/rsync.real /tmp/bin/rsync; pull; ok "control: the same pull is accepted when all of it is in order" "$([ $rc = 0 ] && grep -q '^RECEIVED' /tmp/fd3 && echo yes || echo no)"; fresh
exec 8</dst/d
flock -n 8 || exit 2
  pull
  ok "concurrent run refused" "$([ "$rc" = 1 ] && grep -q 'lock unavailable' /tmp/out && echo yes || echo no)"
exec 8<&-
echo "passed $pass, failed $fail"; [ $fail = 0 ]
