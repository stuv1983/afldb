#!/bin/sh
# Stream O (cycle 23 Dec 2026 b), ISSUE-357: READ-ONLY summary of the pulled hourly disk-status log on streamanator
# (/home/arm/afldb-ops/state/disk-check.log, written by the installed :47 cron of afldb-disk-check.sh). It reads that one
# file and writes only to stdout. It is NOT the Phase A assessment (that needs the production prune journal); it is the
# part of Phase A visible from the owner host: hourly samples, rc, the prune unit's last result and age, disk and tree size.
f=${1:-/home/arm/afldb-ops/state/disk-check.log}
TZ=UTC gawk '
function ep(ts, c) { c = ts; gsub(/[-T:Z]/, " ", c); return mktime(c) }
{ t = ep($1) }
/AFLDB_DISK_STATUS/ {
  n++; for (i = 1; i <= NF; i++) { split($i, a, "="); v[a[1]] = a[2] }
  st[$3]++; pr[v["prune_result"]]++; rc[$2]++
  age = v["prune_age_min"] + 0; if (age > amax) amax = age; if (age > 20) late++
  if (first == "") { first = $1; f_free = v["free_gib"]; f_files = v["app_files"]; f_mib = v["app_mib"] }
  last = $1; l_free = v["free_gib"]; l_files = v["app_files"]; l_mib = v["app_mib"]
  if (v["free_gib"] + 0 < fmin || fmin == "") fmin = v["free_gib"] + 0
  if (v["app_mib"] + 0 > mmax) mmax = v["app_mib"] + 0
  if (prev != "" && t - prev > 5400) { gaps++; gl = gl sprintf("\n  gap %.1f h before %s", (t - prev) / 3600, $1) }
  prev = t; next
}
{ other++; ol = ol "\n  " substr($0, 1, 120) }
END {
  print "status lines " n " (" first " .. " last ")"
  for (k in st) print "status " k " " st[k]
  for (k in rc) print k " " rc[k]
  for (k in pr) print "prune_result " k " " pr[k]
  print "prune_age_min max " amax "; samples with age > 20 min: " late + 0
  print "hourly gaps > 90 min: " gaps + 0 gl
  print "free_gib first " f_free " last " l_free " min " fmin
  print "app_files first " f_files " last " l_files "; app_mib first " f_mib " last " l_mib " max " mmax
  print "non-status lines " other + 0 ol
}' "$f"
