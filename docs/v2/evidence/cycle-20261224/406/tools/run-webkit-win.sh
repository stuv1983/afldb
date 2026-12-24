#!/usr/bin/env bash
# Stream A (c24): Playwright WebKit 26.5 pass from the Windows workstation (WebKit cannot start on the Linux host: missing
# system libraries; no sudo). The isolated build runs on streamanator on a loopback port; an SSH tunnel maps the same port
# number here, so the probes' 381x port check holds. Playwright WebKit is NOT Safari: label every result that way.
# usage (Git Bash on Windows): [SKIPC=1] [SKIPW=1] run-webkit-win.sh <build> <port> <tag>   (skip the colour probe / the walks)
set -u
# Git Bash rewrites a lone "/" argument item into its install path (seen 24 Dec: route "C:/Program Files/Git/"); off.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'
b="$1"; port="$2"; tag="$3"
A=/mnt/ssd/afldb-cycle-20261224/A
SSH="ssh -o BatchMode=yes -i $HOME/.ssh/afldb_dev arm@10.0.40.100"
W=D:/dev/afldb-c24-406; T=$W/docs/v2/evidence/cycle-20261224/406/tools
OUT=${OUT:-D:/tmp/cycle-20261224/returns/A/webkit}; mkdir -p "$OUT"
export PLAYWRIGHT_BROWSERS_PATH='D:\tmp\cycle-20261224\returns\A\pw-win'
ROUTES=${ROUTES:-/,/players,@player,/seasons/2026,/seasons/2026/fixtures,/clubs/footscray,@match,/draft,@records,/search?q=Marcus%20Bontempelli,/coaches,/admin/login,/no-such-page-c24}
WROUTES=${WROUTES:-/,/players,/seasons/2026,/seasons/2019,/clubs/footscray,/draft,@match,@player,@records}
$SSH "$A/build-serve.sh start $b $port" || exit 1
ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -i $HOME/.ssh/afldb_dev -N -L 127.0.0.1:$port:127.0.0.1:$port arm@10.0.40.100 &
tun=$!; sleep 4
u="http://127.0.0.1:$port"
[ "${SKIPC:-0}" = 1 ] || node $T/c-probe.cjs $W "$u" "$OUT/$tag-c-webkit.json" "$tag-webkit" --engine webkit --widths 390,1440 --themes light,dark --routes "$ROUTES" 2>&1 | tail -2
[ "${SKIPW:-0}" = 1 ] || node $T/a-probe.cjs $W "$u" "$OUT/$tag-w-webkit.json" "$tag-w-webkit" --engine webkit --widths 390,1440 --consent declined --focus-walk 1 --routes "$WROUTES" --steps 60 2>&1 | tail -1
[ "${SKIPW:-0}" = 1 ] || node $T/a-probe.cjs $W "$u" "$OUT/$tag-wn-webkit.json" "$tag-wn-webkit" --engine webkit --widths 1440 --consent none --focus-walk 1 --routes "$WROUTES" --steps 60 2>&1 | tail -1
kill $tun 2>/dev/null; wait $tun 2>/dev/null
$SSH "$A/build-serve.sh stop $port"
echo RUN-WEBKIT-DONE $tag
