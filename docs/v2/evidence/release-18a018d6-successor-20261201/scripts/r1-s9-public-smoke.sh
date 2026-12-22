#!/usr/bin/env bash
# D4 AMENDED FORM (2 Dec 2026; owner amended D4: CAND a21eeb05; PREPARED, NOT RUN, NOT APPROVED). Predecessor: this file at SREV4
# f83c19cc (the 1 Dec D4 form, byte-identical to docs/v2/evidence/release-17822b29-20261124/scripts/r1-s9-public-smoke.sh).
# Executable changes: the origin is a REQUIRED first argument and the S9_BASE environment seam is withdrawn (an inherited S9_BASE,
# set at all, is refused), so a shell left over from a rehearsal can never point the live command at a loopback stub; every run
# writes its transcript into a NEW evidence directory (the second argument) that must not exist, created before any request and
# refused if it does; --print-config prints the resolved configuration and exits before creating anything or contacting anyone;
# curl runs with -q (no ~/.curlrc) and --noproxy '*' (no inherited proxy).
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: comments name 24a21815; no code change.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: comments name 3439bb3f; no code change.
# Release 3439bb3f, block S9 = public smoke from the WORKSTATION (unauthenticated; beta gate on). Read-only: GETs only.
# Same expectations as Sunday's a1-s9-public-smoke.sh (B1-RUNBOOK S9), plus: the PREVIOUS build's manifest must answer 404 (the
# edge serves the new build only) and the unauthenticated sitemap/robots codes are recorded (the gate redirects them).
# A 5xx, a 503, or the "Beta gate is on but ..." text anywhere is a rollback trigger.
# Run (workstation Git Bash), only as RUNBOOK section 4 prints it, from "$SUCC4":
#   bash "$SUCC4/r1-s9-public-smoke.sh" https://beta.afldb.com <NEW EVIDENCE DIR> <SERVING BUILD_ID> <OTHER BUILD_ID> [--print-config]
#   after promotion: <3439bb3f BUILD_ID from P3b> XWruOm_9nLCSMY8nGPqYU;  after a rollback: XWruOm_9nLCSMY8nGPqYU <3439bb3f BUILD_ID>
# The only other origin accepted is a loopback rehearsal stub, http://127.0.0.1:<port>, and only as that explicit first argument.
set -uo pipefail
LIVE=https://beta.afldb.com
[ -z "${S9_BASE+x}" ] || { echo "STOP S9_BASE is set in this shell (the rehearsal seam is withdrawn): open a new shell; nothing was contacted"; exit 2; }
# re-pin r2 (D4A-01): the argument count is checked first, so the withdrawn two-argument form gets STOP usage (exit 2), not a bash message
{ [ $# = 4 ] || { [ $# = 5 ] && [ "$5" = --print-config ]; }; } || { echo "STOP usage: <origin> <new evidence dir> <serving BUILD_ID> <other BUILD_ID> [--print-config]"; exit 2; }
B=$1; OUT=$2; BID=$3; OTHER=$4; PC=${5:-}
if [ "$B" = "$LIVE" ]; then MODE=live; elif [[ $B =~ ^http://127\.0\.0\.1:[0-9]{1,5}$ ]]; then MODE=rehearsal; else echo "STOP origin '$B' is neither $LIVE nor a loopback rehearsal stub; nothing was contacted"; exit 2; fi
[[ $BID =~ ^[A-Za-z0-9_-]{1,64}$ && $OTHER =~ ^[A-Za-z0-9_-]{1,64}$ && $BID != "$OTHER" ]] || { echo "STOP bad BUILD_ID arguments"; exit 2; }
echo "S9 CONFIG origin=$B mode=$MODE evidence=$OUT serving=$BID other=$OTHER curl=-q,--noproxy-all"
if [ "$PC" = --print-config ]; then echo "S9 CONFIG ONLY: nothing was created and nothing was contacted"; exit 0; fi
mkdir -- "$OUT" 2> /dev/null || { echo "STOP evidence directory $OUT already exists or cannot be created (each S9 run needs a NEW one; the old one is kept as it is); nothing was contacted"; exit 2; }
exec > >(tee "$OUT/s9.txt") 2>&1
T=$(mktemp); trap 'rm -f "$T"' EXIT
echo "== R1 S9 $(date -u +%FT%TZ) base $B ($MODE) serving $BID evidence $OUT"
fails=0
C() { curl -q --noproxy '*' "$@"; }
chk() { # <label> <expected code> <url> [<expected location path or body fragment>]
  local out code loc ok=1; out=$(C -s -m 30 -o "$T" -w '%{http_code} %{redirect_url}' "$3"); code=${out%% *}; loc=${out#"$code"}; loc=${loc# }
  [ "$code" = "$2" ] || ok=0
  if [ -n "${4:-}" ]; then case $2 in 30*) [[ $loc =~ ^https?://[^/]+(/.*)?$ ]] && [ "${BASH_REMATCH[1]:-/}" = "$4" ] || ok=0;; *) grep -q -- "$4" "$T" || ok=0;; esac; fi
  grep -q 'Beta gate is on but' "$T" && ok=0
  [ $ok = 1 ] && echo "  ok    $1: $code ${loc}" || { echo "  FAIL  $1: $code ${loc} (expected $2 ${4:-})"; fails=$((fails+1)); }
}
rec() { # <label> <url>: record only
  local out; out=$(C -s -m 30 -o "$T" -w '%{http_code} %{redirect_url}' "$2"); echo "  rec   $1: $out"
  case ${out%% *} in 5*) echo "  FAIL  $1: 5xx"; fails=$((fails+1));; esac
}
chk health 200 "$B/api/health" '"database":"ok"'
chk home 307 "$B/" /beta
chk players 307 "$B/players" '/beta?from=%2Fplayers'
chk brownlow-2026 307 "$B/brownlow/2026" '/beta?from=%2Fbrownlow%2F2026'
chk admin 307 "$B/admin/operations" /admin/login
chk build-manifest 200 "$B/_next/static/$BID/_buildManifest.js"
chk other-build-manifest 404 "$B/_next/static/$OTHER/_buildManifest.js"
r=$(C -s -m 30 -D - -o /dev/null "$B/beta" | tr -d '\r'); c=$(echo "$r" | head -1 | awk '{print $2}')
if [ "$c" = 200 ] && echo "$r" | grep -qi '^x-robots-tag: noindex, nofollow'; then echo "  ok    beta: 200 noindex, nofollow"; else echo "  FAIL  beta: $c (expected 200 with X-Robots-Tag noindex, nofollow)"; fails=$((fails+1)); fi
rec sitemap "$B/sitemap.xml"
rec robots "$B/robots.txt"
[ $fails = 0 ] && echo "S9 RESULT PASS" || { echo "S9 RESULT FAIL ($fails)"; exit 1; }
