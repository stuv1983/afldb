#!/usr/bin/env bash
# Stream A, A4 before (f4, fa84e959, port 3753) / after (f5, e599a6c1, port 3754) captures.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; O=$A/shots/a4; mkdir -p $O
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
S="node $A/shot-step.cjs $A/fix/src"
for side in before:3753 after:3754; do
  n=${side%%:*}; port=${side##*:}; U=http://127.0.0.1:$port
  for w in 1440 390; do
    $S $U $O/$n-viewall-$w.png /players/scott-pendlebury-11797 $w fwd -1 --engine chromium --at 'main p a.btn'
  done
  for t in light dark; do
    $S $U $O/$n-draft-group-1440-$t.png /draft 1440 fwd -1 --engine chromium --theme $t --at 'tr.draft-group'
    $S $U $O/$n-footer-1440-$t.png / 1440 fwd -1 --engine chromium --theme $t --at 'body > .site-footer'
  done
  $S $U $O/$n-notfound-1440.png /not-a-page-xyz 1440 fwd -1 --engine chromium
  # RA-02: the unanswered banner over the tab bar, Chromium / at 390, forward to the "Players" card
  $S $U $O/$n-banner-home-390-k18.png / 390 fwd 18 --engine chromium --consent none
done
echo A4-SHOTS-DONE
