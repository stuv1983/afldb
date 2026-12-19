#!/usr/bin/env bash
# Stage the self-hosted design fonts evidence at be3591b2 (F-001 fix) into $C/p1b/export-fonts: results (no staff
# HTML, no secrets, no addresses) and images (for the gitignored reports/ui-evidence folder).
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p1b-kit-20261209T0032Z
C=/mnt/ssd/afldb-i388-p1b-cand-20261209T0057Z; B=/mnt/ssd/afldb-i388-p1b-base-20261209T0032Z
S=be3591b2; O=$C/p1b/out; F=$C/p1b/out-fonts; P=$C/p1b/out-937fa0e7
E=$C/p1b/export-fonts; R=$E/results; I=$E/images
rm -rf "$E"; mkdir -p "$R/builds" "$R/e1" "$R/fonts" "$R/captures" "$R/halted-937fa0e7" "$I"
# Builds: route tables, build logs (cold traced, failed ISSUE-391 attempts, warm), trace summaries
cp "$B/p1b/route-table.txt" "$R/builds/route-table-base.txt"
for L in cand fr sd ca; do
  W=/mnt/ssd/afldb-i388-p1b-$L-20261209T0057Z
  cp "$W/p1b/route-table.txt" "$R/builds/route-table-$L.txt"
  cp "$K/tracebuild-$L-$S.log" "$R/builds/tracebuild-$L-$S.log"
  for f in "$W"/p1b/build-output-$S-attempt*-font-kit-url.log; do [ -f "$f" ] && cp "$f" "$R/builds/$L-$(basename "$f")"; done
  [ -f "$W/p1b/build-output-$S.log" ] && cp "$W/p1b/build-output-$S.log" "$R/builds/$L-build-output-cold-$S.log"
  cp "$W/p1b/build-output.log" "$R/builds/$L-build-output-final-$S.log"
  node "$K/net-trace-sum.cjs" "$W/p1b/net-trace-cold-$S.jsonl" > "$R/builds/net-trace-cold-$L.json"
  node "$K/strace-sum.cjs" "$W/p1b/strace-cold-$S.log" > "$R/builds/strace-cold-$L.json"
  [ -f "$W/p1b/net-trace-warm-$S.jsonl" ] && node "$K/net-trace-sum.cjs" "$W/p1b/net-trace-warm-$S.jsonl" > "$R/builds/net-trace-warm-$L.json"
  [ -f "$K/rebuild-warm-$L-$S.log" ] && cp "$K/rebuild-warm-$L-$S.log" "$R/builds/"
  cp "$F/media-check-$L-$S.json" "$F/media-check-$L-$S.txt" "$R/builds/"
done
# E1: HTML (summary only), CSS, Classic computed style, Classic font check, admin-settings height evidence
cp "$O/html-compare/html-compare.json" "$O/html-compare.txt" "$O/css-bytes.json" "$O/compare-styles-classic.json" "$R/e1/" 2>/dev/null || true
cp "$O/admin-settings-390-height-diff.txt" "$R/e1/"
cp "$F/classic-font-check-cand-$S.json" "$F/classic-font-check-base.json" "$R/e1/"
for b in cand base; do for w in 1440 834 390; do cp "$O/pw-classic-$b/capture-meta.$w.json" "$R/e1/capture-meta-classic-$b.$w.json"; done; cp "$O/pw-classic-$b.log" "$R/e1/"; done
# Fonts: measurements against the bee4795f-era builds, Stats Desk face scans, Linux font-level widths
cp "$F/measure-before.json" "$F/measure-after-$S.json" "$F/measure-compare-$S.json" "$R/fonts/"
cp "$F/sd-face-scan-937fa0e7.json" "$F/sd-face-scan-$S.json" "$R/fonts/"
cp "$F/hint-view-$S/hint-view.json" "$R/fonts/hint-view-linux-$S.json"
mkdir -p "$I/hint-view-linux"; cp "$F/hint-view-$S"/*.png "$I/hint-view-linux/"
# Captures (preview, live): logs and metas
cp "$O/pw-preview.log" "$O/pw-preview"/capture-meta.preview.*.json "$R/captures/"
for d in fr sd ca; do cp "$O/pw-live-$d.log" "$O/pw-live-$d"/capture-meta.live.*.json "$O/site-design-check-$d.txt" "$R/captures/"; done
# The halted run at 937fa0e7 (F-001 found): Classic computed style and the weight scan
cp "$P/compare-styles-classic.json" "$R/halted-937fa0e7/" 2>/dev/null || true
cp "$F/classic-weight-scan-cand.txt" "$F/measure-compare.json" "$R/halted-937fa0e7/" 2>/dev/null || true
cp "$O"/admin-census-*.json "$O"/admin-sessions-revoke.json "$O"/search-count-*.json "$R/" 2>/dev/null || true
# Images: Classic, preview, live
for b in cand base; do mkdir -p "$I/classic-$b"; cp -r "$O/pw-classic-$b/images/." "$I/classic-$b/"; done
cp -r "$O/pw-preview/images/preview" "$I/"
for d in fr sd ca; do mkdir -p "$I/live"; cp -r "$O/pw-live-$d/images/live/." "$I/live/" 2>/dev/null || true; done
find "$R" -name "computed-style*.json" -delete
# No address, no OTP material, no session cookie may leave.
grep -rliE "(@|%40)example\.invalid|afldb-i388-p1a-20261208t1029z(@|%40)" "$R" && { echo "ADDRESS FOUND"; exit 3; } || true
grep -rli "otpauth" "$R" && { echo "OTPAUTH FOUND"; exit 4; } || true
grep -rliE "afldb_session|afldb_beta=" "$R" && { echo "COOKIE FOUND"; exit 5; } || true
grep -rhoE "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}" "$R" | sort | uniq -c || true
find "$E" -type f | wc -l; du -sh "$R" "$I"
tar -C "$E" -czf "$C/p1b/export-fonts.tgz" results images
