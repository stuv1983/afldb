#!/usr/bin/env bash
# Stream O: put NL search telemetry rows into the PRIVATE app DB afldb_v2_oapp_test by searching the isolated build
# (the same rows the overnight Stream F probe left behind: repeated "Marcus Bontempelli" name searches, plus a few others).
# usage: seed-telemetry.sh <port>
set -u
port="$1"; case "$port" in 366[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
enc() { node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"; }
n=0
for i in $(seq 1 30); do
  for q in "Marcus Bontempelli" ; do
    c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/search?q=$(enc "$q")"); n=$((n+1)); echo "$n $c $q"; sleep 1.2
  done
done
for q in "who kicked the most goals in the rain" "best ruckman of the 1970s by hitouts" "which umpire gave the most free kicks" "players with tattoos" "most goals in a grand final" "Dustin Martin" "Gary Ablett"; do
  c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/search?q=$(enc "$q")"); n=$((n+1)); echo "$n $c $q"; sleep 1.2
done
echo SEED-DONE
