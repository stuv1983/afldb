#!/usr/bin/env bash
# Stream 406 (c24b): the Windows Firefox pass over one served design: colour and field probe at 390, keyboard walks at 390 with the
# consent banner answered and unanswered, the wf-probe parts and the residual images. usage: ff-design.sh <repo> <port> <design> <out>
R="$1"; u="http://127.0.0.1:$2"; d="$3"; O="$4"; T=$R/docs/v2/evidence/cycle-20261224b/406/tools
P='/,/players,@player,/seasons/2026,/seasons/2026/fixtures,/clubs/footscray,@match,/draft,@records,/search?q=Marcus%20Bontempelli,/coaches,/admin/login'
W='/,/players,/seasons/2026,/clubs/footscray,/draft,@match,@player,@records'
node $T/c-probe.cjs $R $u $O/c-$d.json $d-winff --engine firefox --widths 390 --themes light,dark --routes "$P" 2>&1 | tail -2
node $T/a-probe.cjs $R $u $O/w-$d.json $d-walk --engine firefox --widths 390 --consent declined --routes "$W" --steps 60 2>&1 | tail -1
node $T/a-probe.cjs $R $u $O/wn-$d.json $d-walk-banner --engine firefox --widths 390 --consent none --routes "$W" --steps 60 2>&1 | tail -1
[ "$d" = classic ] || node $T/wf-probe.cjs $R $u $O/wf-$d.json $O/shots/wf $d
[ "$d" = classic ] || node $T/residual-shots.cjs $R $u $O/shots/residuals --design $d
echo FF-DESIGN-DONE $d
