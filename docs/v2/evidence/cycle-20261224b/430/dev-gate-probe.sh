#!/usr/bin/env bash
# AFLDB-ISSUE-430: read-only check of the beta gate's anonymous redirect. Run on the DEV host against the service's
# loopback port, after the deployment. Sends unauthenticated GETs only: no cookie, no access code, no database.
#   ./dev-gate-probe.sh [base]          default http://127.0.0.1:3100; only a loopback base is accepted
# It proves what the gate puts in Location. It cannot prove the landing after admission: that needs a code or a magic link.
set -uo pipefail
BASE=${1:-http://127.0.0.1:3100}
[[ $BASE =~ ^http://(127\.0\.0\.1|localhost):[0-9]+$ ]] || { echo "REFUSE: loopback base only"; exit 2; }
pass=0; fail=0
probe() { # <label> <request path> <expected Location path and query> [curl header args...]
  local label=$1 path=$2 want=$3 out code cc loc; shift 3
  out=$(curl -sS -o /dev/null -D - --max-time 20 --path-as-is "$@" "$BASE$path" | tr -d '\r') || out=''
  code=$(sed -n '1s/^HTTP[^ ]* \([0-9]*\).*/\1/p' <<<"$out")
  loc=$(sed -n 's/^[Ll]ocation: //p' <<<"$out" | sed -E 's#^https?://[^/]+##')
  cc=$(sed -n 's/^[Cc]ache-[Cc]ontrol: //p' <<<"$out")
  if [[ $code == 307 && $loc == "$want" && $cc == 'private, no-store' ]]; then pass=$((pass+1)); echo "PASS $label"
  else fail=$((fail+1)); echo "FAIL $label: code=$code location=$loc cache-control=$cc want=$want"; fi
}
F='/beta?from=%2Fseasons%2F2027%2Ffixtures%3Fclub%3Drichmond'
probe 'fixture filter'        '/seasons/2027/fixtures?club=richmond' "$F"
probe 'client navigation'     '/seasons/2027/fixtures?club=richmond&_rsc=abc12' "$F" -H 'RSC: 1'
probe 'several parameters'    '/match-search?season=2024&club=richmond&club=carlton' '/beta?from=%2Fmatch-search%3Fseason%3D2024%26club%3Drichmond%26club%3Dcarlton'
probe 'encoded value'         '/players?q=a%2Bb+c' '/beta?from=%2Fplayers%3Fq%3Da%252Bb%2Bc'
probe 'credential name'       '/players?token=probe-not-a-token&page=2' '/beta?from=%2Fplayers%3Fpage%3D2'
probe 'ordinary page'         '/players' '/beta?from=%2Fplayers'
probe 'home'                  '/' '/beta'
echo "TOTAL pass $pass fail $fail"
[[ $fail == 0 ]]
