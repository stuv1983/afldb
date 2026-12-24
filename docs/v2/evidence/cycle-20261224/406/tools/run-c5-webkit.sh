#!/usr/bin/env bash
# Stream A (c24): C5 before/after (admin table wrappers focused from the keyboard) in Chromium on the host and in
# Playwright WebKit 26.5 on the Windows workstation (NOT Safari), through an SSH tunnel to the same loopback port.
# The synthetic admin signs in once on the host; its session (disposable database, loopback only) is copied to a 0600
# file outside the repository for the WebKit run and deleted on both machines afterwards.
# usage (Git Bash on Windows): run-c5-webkit.sh <build> <port> <prefix>
set -u
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'
b="$1"; port="$2"; prefix="$3"
A=/mnt/ssd/afldb-cycle-20261224/A
SSH="ssh -o BatchMode=yes -i $HOME/.ssh/afldb_dev arm@10.0.40.100"
W=D:/dev/afldb-c24-406; T=$W/docs/v2/evidence/cycle-20261224/406/tools
OUT=D:/tmp/cycle-20261224/returns/A/webkit-shots; ST=D:/tmp/cycle-20261224/returns/A/pw-state; mkdir -p "$OUT" "$ST"
export PLAYWRIGHT_BROWSERS_PATH='D:\tmp\cycle-20261224\returns\A\pw-win'
ONLY=admin-recent-focus-390,admin-audit-focus-320-dark
$SSH "$A/build-serve.sh start $b $port" || exit 1
$SSH "export PATH=\$HOME/.nvm/versions/node/v22.23.2/bin:\$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers; timeout 600 node $A/shots.cjs $A/fix/src http://127.0.0.1:$port $A/shots/ba $prefix --engine chromium --design classic --admin-dir $A/admin-cred --only $ONLY --state-out $A/admin-cred/state-$prefix.json 2>&1 | tail -3"
scp -q -o BatchMode=yes -i $HOME/.ssh/afldb_dev arm@10.0.40.100:$A/admin-cred/state-$prefix.json "$ST/state.json" && chmod 600 "$ST/state.json"
ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -i $HOME/.ssh/afldb_dev -N -L 127.0.0.1:$port:127.0.0.1:$port arm@10.0.40.100 &
tun=$!; sleep 4
node $T/shots.cjs $W "http://127.0.0.1:$port" "$OUT" "$prefix" --engine webkit --design classic --only $ONLY --state-in "$ST/state.json" 2>&1 | tail -3
kill $tun 2>/dev/null; wait $tun 2>/dev/null
rm -f "$ST/state.json"; $SSH "rm -f $A/admin-cred/state-$prefix.json; $A/build-serve.sh stop $port"
echo RUN-C5-DONE $prefix
