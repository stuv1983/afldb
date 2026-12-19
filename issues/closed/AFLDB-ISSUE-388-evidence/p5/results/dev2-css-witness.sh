#!/usr/bin/env bash
# N11 step 6 CSS witness (14 Dec 2026): for each of the three design stylesheets, fetch it from each of workers 1-4 over http://localhost:3100
# (connection: close, so workers rotate) and COUNT the O-1 selector (.ds-page:is( inside the max-width:760px block of the ds-stats-desk sheet)
# and the F-M7-01 selector string (:placeholder-shown::-webkit-search-cancel-button) per worker per sheet. Counts only; static assets, no logging route.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
R=/home/arm/afldb-releases/current/.next/standalone/.next/static/css
D="$1"; mkdir -p "$D"
for f in "$R"/*.css; do
  b=$(basename "$f")
  if grep -q 'ds-stats-desk' "$f"; then d=stats-desk; elif grep -q 'ds-footy-record' "$f"; then d=footy-record; elif grep -q 'ds-club-archive' "$f"; then d=club-archive; else continue; fi
  for i in $(seq 1 60); do
    w=$(curl -s -m 10 -D "$D/h.txt" -o "$D/body.tmp" -H 'connection: close' "http://localhost:3100/_next/static/css/$b" -w '%{http_code}' | tr -d '\r\n')
    wk=$(grep -i '^x-afldb-worker:' "$D/h.txt" | tr -d '\r' | awk '{print $2}')
    [ "$w" = 200 ] && [ -n "$wk" ] && [ ! -e "$D/$d.w$wk.css" ] && cp "$D/body.tmp" "$D/$d.w$wk.css"
    [ "$(ls "$D" | grep -c "^$d\.w[1-4]\.css\$")" = 4 ] && break
  done
done
rm -f "$D/h.txt" "$D/body.tmp"
node -e '
const fs = require("fs"); const D = process.argv[1]; let bad = 0;
for (const d of ["stats-desk", "footy-record", "club-archive"]) for (const w of [1, 2, 3, 4]) {
  const f = `${D}/${d}.w${w}.css`;
  if (!fs.existsSync(f)) { console.log(`${d} worker ${w}: NOT SERVED`); bad++; continue; }
  const s = fs.readFileSync(f, "utf8");
  const ph = s.split(":placeholder-shown::-webkit-search-cancel-button").length - 1;
  let o1 = "-";
  if (d === "stats-desk") {
    // count .ds-page:is( inside every @media (max-width:760px) block (balanced braces)
    let n = 0; let from = 0; const re = /@media[^{]*max-width:\s*760px[^{]*\{/g; let m;
    while ((m = re.exec(s))) { let depth = 1; let i = m.index + m[0].length; while (i < s.length && depth) { const c = s[i++]; if (c === "{") depth++; else if (c === "}") depth--; } n += s.slice(m.index, i).split(".ds-page:is(").length - 1; }
    o1 = n;
    if (!(n > 0)) bad++;
  }
  if (!(ph > 0)) bad++;
  console.log(`${d} worker ${w}: bytes ${s.length} placeholder-cancel-selector count ${ph}` + (d === "stats-desk" ? `; .ds-page:is( inside 760px blocks count ${o1}` : ""));
}
console.log(bad ? `CSS WITNESS FAIL (${bad})` : "CSS WITNESS PASS");
process.exit(bad ? 1 : 0);' "$D"
