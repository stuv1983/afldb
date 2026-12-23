#!/usr/bin/env bash
# Stream A: every A4+A5 comparison (base 79c755ae vs f6 bdffd0f4, same probe) into one markdown file.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; cd $A/results; export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
C="node $A/a5-cmp.cjs"
{
  echo "# A4 + A5: base 79c755ae vs f6 bdffd0f4 (merged tree), probe a4-sidecell; tools/a5-cmp.cjs"
  for e in chromium firefox; do
    $C "Classic, consent declined, 320/390/1024/1440, $e" b5-$e.json,b5w-$e.json f6-$e.json,f6w-$e.json --remain
    $C "Classic, banner unanswered, 320/390/1024/1440 x800, $e" b5n-$e.json,b5nw-$e.json f6n-$e.json,f6nw-$e.json --remain
    $C "Classic, banner unanswered, 390x600, $e" b5n6-$e.json f6n6-$e.json --remain
    $C "Admin 390, $e (base run earlier, data grew between runs)" adm-b5-$e.json adm-f6-$e.json --remain
  done
  $C "Admin 390, firefox, base re-run on the same data" adm-b5s-firefox.json adm-f6-firefox.json --remain
  for d in stats-desk footy-record club-archive; do for e in chromium firefox; do
    $C "$d, consent declined, 390/1440, $e" b5-$d-$e.json f6-$d-$e.json --remain
  done; done
  echo; echo "# Intermediate: A4 only (f5 e599a6c1) vs base, Classic"
  for e in chromium firefox; do
    $C "Classic f5, consent declined, $e" b5-$e.json,b5w-$e.json f5-$e.json,f5w-$e.json
    $C "Classic f5, banner unanswered, $e" b5n-$e.json,b5nw-$e.json f5n-$e.json,f5nw-$e.json
  done
} > a4-a5-compare.md
echo "lines $(wc -l < a4-a5-compare.md)"
