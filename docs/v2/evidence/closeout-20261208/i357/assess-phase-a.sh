#!/bin/sh
# ISSUE-357 Phase A (dry run) assessment summariser, prepared 8 Dec 2026 for the 14-day review (no earlier than
# Sun 20 Dec 2026, after the 13:37 AEDT run). Read-only: it reads journal lines on stdin and writes only to stdout.
#
# On production as arm (kit section 5, with ISO timestamps so gaps can be measured):
#   journalctl -u afldb-isr-prune --since '2026-12-06 13:22:12' -o short-iso | grep 'afldb-isr-prune: ' | sh assess-phase-a.sh
# Needs an awk with mktime (gawk; tested with GNU Awk 5.2.1 on streamanator). If production's awk lacks it, save the
# journalctl output to a file, copy it to streamanator and pipe it there.
# Optional: EXPECT_TARGET=<serving tree path> flags any run whose target differs (default: report targets only).
#
# Reports: runs, expected runs at one per 15 min since the first line, missed ticks (gap > 20 min), rc and mode counts,
# targets, elapsed_s max and the count over 300 s (the P-proposal bound for one pass), would-delete entries and KiB
# (first, last, max). FLAG lines are findings for the owner's review; the script decides nothing.
TZ=UTC awk -v want="${EXPECT_TARGET:-}" '
function epoch(ts,   c) {  # 2026-12-06T13:21:32+1100 or +11:00
  c = ts; gsub(/[-T:]/, " ", c); sub(/[+-][0-9 ]+$/, "", c)
  return mktime(c) - off(ts)
}
function off(ts,   s, h, m) { s = substr(ts, 20); gsub(/:/, "", s); if (s !~ /^[+-][0-9][0-9][0-9][0-9]$/) return 0
  h = substr(s, 2, 2) + 0; m = substr(s, 4, 2) + 0; return (substr(s, 1, 1) == "-" ? -1 : 1) * (h * 3600 + m * 60) }
/afldb-isr-prune: mode=/ {
  n++
  if ($1 ~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T/) {
    t = epoch($1); if (first == "") { first = t; firstts = $1 } else if (t - last > 1200) { gaps++; gapl = gapl "\n  gap " int((t - last) / 60) " min before " $1 }
    last = t; lastts = $1
  }
  mode = ""; rc = ""; el = ""; tg = ""; en = ""; kb = ""
  for (i = 1; i <= NF; i++) {
    if ($i ~ /^mode=/) mode = substr($i, 6); else if ($i ~ /^rc=/) rc = substr($i, 4)
    else if ($i ~ /^elapsed_s=/) el = substr($i, 11) + 0; else if ($i ~ /^target=/) tg = substr($i, 8)
    else if ($i ~ /^entries=/) en = substr($i, 9) + 0; else if ($i ~ /^disk_KiB=/) kb = substr($i, 10) + 0
  }
  modes[mode]++; rcs[rc]++; if (tg != "") tgs[tg]++
  if (el > elmax) elmax = el; if (el > 300) slow++
  if (en != "") { if (fe == "") { fe = en; fk = kb } le = en; lk = kb; if (en > emax) emax = en; if (kb > kmax) kmax = kb }
  if (want != "" && tg != want) badt++
}
END {
  if (n == 0) { print "FLAG no afldb-isr-prune summary lines on stdin"; exit 1 }
  print "runs " n
  if (first != "") { expn = int((last - first) / 900) + 1
    printf "window %s .. %s (%.1f days); expected at 15 min %d; missed ticks (gap > 20 min) %d%s\n", firstts, lastts, (last - first) / 86400, expn, gaps + 0, gapl }
  else print "FLAG no timestamps (use -o short-iso); gaps not measured"
  for (k in rcs) { print "rc=" k " " rcs[k]; if (k != "0") print "FLAG " rcs[k] " run(s) with rc=" k }
  for (k in modes) { print "mode=" k " " modes[k]; if (k != "dry-run") print "FLAG " modes[k] " run(s) with mode=" k " in Phase A" }
  nt = 0; for (k in tgs) { nt++; print "target " tgs[k] " " k }
  if (nt != 1) print "FLAG " nt " distinct targets (a release change during Phase A moves the target; check it matches the serving release)"
  if (badt) print "FLAG " badt " run(s) not on EXPECT_TARGET"
  print "elapsed_s max " elmax + 0 "; over 300 s: " slow + 0; if (slow) print "FLAG " slow " run(s) over 300 s"
  if (fe != "") print "would delete entries first " fe " last " le " max " emax "; disk_KiB first " fk " last " lk " max " kmax
  if (gaps) print "FLAG " gaps " missed tick(s)"
}'
