#!/usr/bin/env bash
# Stream A, A4: Windows 11 Firefox 390 walks through an SSH tunnel to one isolated streamanator build.
# usage: win-walk.sh <remote port 3753|3754> <label prefix wb5|wf5>
set -u
RP="$1"; L="$2"; R=/d/tmp/cycle-20261223b/returns/A
cd "$R" || exit 1
export MSYS_NO_PATHCONV=1 PLAYWRIGHT_BROWSERS_PATH='D:/tmp/cycle-20261223b/returns/A/pw-win' PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1
ssh -N -o BatchMode=yes -o ExitOnForwardFailure=yes -i "$HOME/.ssh/afldb_dev" -L 127.0.0.1:3755:127.0.0.1:$RP arm@10.0.40.100 &
TP=$!; echo "tunnel pid $TP -> $RP"; sleep 5
P=D:/dev/afldb-c23b-406/docs/v2/evidence/cycle-20261223b/406/tools/a-probe.cjs
mkdir -p results-win5
node $P D:/dev/afldb-c23b-406 http://127.0.0.1:3755 D:/tmp/cycle-20261223b/returns/A/results-win5/$L-public-firefox.json $L-public-firefox \
  --engine firefox --widths 390 --routes "/,/players,/seasons/2026,/clubs/footscray,/draft,@match,@player" --steps 60 2>&1 | tail -1
node $P D:/dev/afldb-c23b-406 http://127.0.0.1:3755 D:/tmp/cycle-20261223b/returns/A/results-win5/$L-admin-firefox.json $L-admin-firefox \
  --engine firefox --widths 390 --routes "/admin/settings,/admin,/admin/nl-search" --steps 60 --admin-dir D:/tmp/cycle-20261223b/returns/A/cred 2>&1 | tail -1
kill $TP; echo "WIN-$L-DONE"
