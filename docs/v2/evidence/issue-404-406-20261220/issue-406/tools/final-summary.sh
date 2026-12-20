#!/usr/bin/env bash
# usage: bash final-summary.sh <W>   (prints the whole before/after comparison)
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="$1"; cd "$W"
echo "ISSUE-406 W-A11Y before/after summary, generated $(date -u +%FT%TZ)"
echo "Chromium $(node -e 'console.log(require("./res/base-classic-tab.json").version)'); base = e042beca, candidate = e042beca + src/styles/globals.css (ISSUE-406)"
for d in classic footy-record stats-desk club-archive; do
  echo; echo "################ $d: keyboard Tab / Shift+Tab (light), BASE then CANDIDATE"
  node summarise2.cjs tab res/base-$d-tab.json res/cand-$d-tab.json | cut -c1-175
  echo "---- dark (390 and 1440)"
  node summarise2.cjs tab res/base-$d-tabdark.json res/cand-$d-tabdark.json | cut -c1-175
done
echo; echo "################ Stats Desk, scripts blocked (CSS-only state), 390"
node summarise2.cjs tab res/base-stats-desk-tab-nojs.json res/cand-stats-desk-tab-nojs.json | cut -c1-175
echo; echo "################ appearance: masked first-viewport screenshots, base vs candidate (identical = same sha256 of the PNG)"
for d in classic footy-record stats-desk club-archive; do for s in light dark; do echo -n "$d $s: "; node summarise2.cjs shots res/base-$d-mshots-$s.json res/cand-$d-mshots-$s.json | tr '\n' ' '; echo; done; done
echo -n "noise control, base vs base (unmasked): "; node summarise2.cjs shots res/base-classic-shots-light.json res/base-classic-shots2-light.json | tr '\n' ' '; echo
echo; echo "################ anchors and skip link (target top in viewport px; base vs candidate)"
for d in classic footy-record stats-desk club-archive; do echo "== $d"; node summarise2.cjs anchors res/base-$d-anchors.json res/cand-$d-anchors.json | sed 's/^/  /' | cut -c1-150; done
echo; echo "################ pointer, touch, reduced motion"
for d in classic footy-record stats-desk club-archive; do echo -n "$d: "; node summarise2.cjs pcmp res/base-$d-pointer.json res/cand-$d-pointer.json | head -n 1; done
echo; echo "################ pinned table regions (Tab through the table)"
for d in classic footy-record stats-desk club-archive; do echo -n "$d: "; node summarise2.cjs pincmp res/base-$d-pinned.json res/cand-$d-pinned.json; done
echo; echo "################ nested containers (expanded table, nav sheet)"
for d in classic footy-record stats-desk club-archive; do for r in base cand; do node summarise2.cjs nested res/$r-$d-nested.json; done; done
echo; echo "################ error boundary (fault server, DB port closed), Classic"
node -e 'for (const f of ["base-classic","cand-classic"]) { const r=require("./res/"+f+"-fault.json"); for (const x of r.rows) console.log(f,x.route,"w"+x.w,"status",x.status,"steps",x.fwd.steps+x.rev.steps,"fullyCovered",x.fwd.full+x.rev.full,"partlyCovered",x.fwd.partial+x.rev.partial) }'
echo; echo "################ F-002-INFO pre-hydration (chunks blocked) .focus() failures, Club Archive base build, 390"
node -e 'for (const f of ["f002-ca-base-blocked","f002-ca-base-blocked-css","f002-ca-base-blocked-css2"]) { const r=require("./res/"+f+".json"); console.log(f, JSON.stringify(r.rows.map(x=>({route:x.route,tested:x.tested,fails:x.fails})))) }'
