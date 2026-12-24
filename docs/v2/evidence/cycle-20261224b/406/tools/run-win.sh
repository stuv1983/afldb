#!/usr/bin/env bash
# Stream 406 (c24b): serve one isolated build on streamanator, tunnel its loopback port here and run a command against it from
# Windows. usage (Git Bash): run-win.sh <build> <port> -- <command...>
set -u
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'
b="$1"; port="$2"; shift 3
A=/mnt/ssd/afldb-cycle-20261224b/406; K="$HOME/.ssh/afldb_dev"; R=arm@10.0.40.100
ssh -o BatchMode=yes -i "$K" $R "$A/build-serve.sh start $b $port" || exit 1
ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -i "$K" -N -L 127.0.0.1:$port:127.0.0.1:$port $R &
tun=$!; sleep 3
"$@"; rc=$?
kill $tun 2>/dev/null; wait $tun 2>/dev/null
ssh -o BatchMode=yes -i "$K" $R "$A/build-serve.sh stop $port"
echo "RUN-WIN-DONE $b rc=$rc"; exit $rc
