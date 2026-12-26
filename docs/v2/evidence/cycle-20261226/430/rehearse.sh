#!/usr/bin/env bash
# AFLDB-ISSUE-430 rehearsal of the DEV Caddy change on streamanator, as arm, without sudo. The live Caddy is never contacted:
# the live file is only read, and a private Caddy runs on loopback with its own admin port, upstream and log file.
#   rehearse.sh config                 patch, hashes, adapt, validate; what differs outside logging
#   rehearse.sh design <design> [both] gate journeys through the proposed configuration (both: the current one first, then the
#                                      reload, a refused broken reload, the application down, and the rollback)
# Needs W (workspace), a gate-on build in $W/out/<design>, the database copy and code file made by the stream's own setup.
set -uo pipefail
W="${W:?workspace}"; E="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$E/../../../../.." && pwd)"
LIVE=/etc/caddy/Caddyfile; PATCH="$REPO/deploy/host-policy/dev-caddy-log-filter.patch"
WANT_LIVE=bff32c85854903372a5b12ea3e1e708503f7ac0e4e851e8dd999cabaf5c9e702
WANT_NEW="$(sed -n 's/^\([0-9a-f]\{64\}\)  Caddyfile.new$/\1/p' "$E/CADDY-PACKET.md")"
APP=3820; PROXY=3822; ADMIN=3823; C="$W/caddy"; LOG="$C/access.log"; ERR="$C/stderr.log"
export XDG_DATA_HOME="$C/xdg" XDG_CONFIG_HOME="$C/xdg"
pass=0; fail=0
expect() { if [[ "$3" == "$2" ]]; then pass=$((pass+1)); echo "PASS  $1 ($3)"; else fail=$((fail+1)); echo "FAIL  $1: want $2, got $3"; fi; }
total() { echo "== TOTAL $1: $pass passed, $fail failed"; (( fail == 0 )); }
mkdir -p "$C"
config() {
  expect "live file is the pinned one" "$WANT_LIVE" "$(sha256sum "$LIVE" | cut -d' ' -f1)"
  cp "$LIVE" "$C/Caddyfile.current"; cp "$LIVE" "$C/Caddyfile.new"
  patch --quiet --fuzz=0 "$C/Caddyfile.new" "$PATCH"; expect "patch applies without fuzz" 0 "$?"
  expect "patched file is the pinned one" "$WANT_NEW" "$(sha256sum "$C/Caddyfile.new" | cut -d' ' -f1)"
  for v in current new; do
    caddy adapt --config "$C/Caddyfile.$v" --adapter caddyfile > "$C/$v.json" 2> "$C/$v.adapt"; expect "caddy adapt, $v" 0 "$?"
    node "$E/iso-config.mjs" "$C/$v.json" "$C/$v.iso.json" $PROXY $ADMIN $APP "$LOG"
    caddy validate --config "$C/$v.iso.json" > "$C/$v.validate" 2>&1; expect "caddy validate, $v" 0 "$?"
  done
  expect "routes, proxy and headers" "identical outside logging" "$(node "$E/iso-config.mjs" "$C/current.json" "$C/new.json")"
  caddy fmt --diff "$C/Caddyfile.new" > /dev/null 2>&1; expect "caddy fmt: nothing to change" 0 "$?"
  patch --quiet --fuzz=0 -R "$C/Caddyfile.new" "$PATCH" && expect "reverse patch restores the live bytes" "$WANT_LIVE" "$(sha256sum "$C/Caddyfile.new" | cut -d' ' -f1)"
  patch --quiet --fuzz=0 "$C/Caddyfile.new" "$PATCH"
}
start_caddy() { : > "$ERR"; setsid nohup caddy run --config "$C/$1.iso.json" >> "$ERR" 2>&1 < /dev/null & echo $! > "$C/pid"; for _ in $(seq 20); do curl -s -o /dev/null "http://127.0.0.1:$ADMIN/config/" && return; sleep 0.5; done; echo "caddy did not start"; }
stop_caddy() { kill "$(cat "$C/pid")" 2>/dev/null; sleep 1; rm -f "$C/pid"; }
reload() { caddy reload --address "127.0.0.1:$ADMIN" --config "$1" --force > "$C/reload.out" 2>&1; echo $?; }
from=0; mark() { from=$(wc -l < "$LOG" 2>/dev/null || echo 0); efrom=$(wc -l < "$ERR"); }
since() { tail -n +$((from + 1)) "$LOG"; }
# Lines written since mark() that hold a query value, in any field and any encoding.
hits() { since | grep -ciE 'zqmark|club(=|%3D|%253D|%22%3A)(richmond|carlton)'; }
fields() { since | node -e '
  const f = {}; const walk = (o, p) => { for (const [k, v] of Object.entries(o)) { const q = p ? p + ">" + k : k; if (v && typeof v === "object" && !Array.isArray(v)) walk(v, q); else if (/zqmark|club(=|%3D|%253D|%22%3A)(richmond|carlton)/i.test(JSON.stringify(v))) f[q] = (f[q] || 0) + 1; } };
  require("fs").readFileSync(0, "utf8").split("\n").filter(Boolean).forEach((l) => walk(JSON.parse(l), ""));
  console.log(Object.entries(f).sort().map(([k, n]) => k + " " + n).join(", ") || "none");'; }
# After an outage Caddy sends nothing to the application until its next health check (30 s).
ready() { for _ in $(seq 80); do [[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PROXY/beta")" == 200 ]] && break; sleep 0.5; done; }
traffic() { ready; mark; ( cd "$REPO" && node "$E/traffic.mjs" "http://127.0.0.1:$PROXY" "$W/code" ) > "$W/logs/traffic-$1.txt" 2>&1; local rc=$?; grep -E '^(FAIL|INFO|TOTAL)' "$W/logs/traffic-$1.txt"; expect "gate journeys, $1" 0 "$rc"; }
down() { # <label> <yes|no: does the error record on stderr (the journal) hold the query>
  mark; local code; code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PROXY/search?q=zqmarkdown")"; sleep 1
  expect "application down, $1: Caddy answers 502 or 503" yes "$([[ "$code" == 50[23] ]] && echo yes || echo "$code")"
  expect "  an error record is written" yes "$(tail -n +$((efrom + 1)) "$ERR" | grep '"uri"' | grep -q '/search' && echo yes || echo no)"
  expect "  it holds the query" "$2" "$(tail -n +$((efrom + 1)) "$ERR" | grep zqmarkdown > /dev/null && echo yes || echo no)"
}
# The token pages, then the same log lines and Caddy's stderr searched for every secret value, in any encoding.
leaks() { node "$E/leaks.mjs" "$1" "$2" "$W/journeys.json" "$W/logs/leaks-$3.txt"; }
tokens() { # <label>
  ready; mark; ( cd "$REPO" && node "$E/tokens.mjs" "http://127.0.0.1:$PROXY" "$W/journeys.json" ) > "$W/logs/tokens-$1.txt" 2>&1; local rc=$?
  grep -E '^(FAIL|TOTAL)' "$W/logs/tokens-$1.txt"; expect "token pages, $1" 0 "$rc"
}
tokens_down() { # <design> <label> <yes|no>
  "$W/app.sh" stop; "$W/app.sh" start "$1"; ready; mark
  ( cd "$REPO" && node "$E/tokens.mjs" "http://127.0.0.1:$PROXY" "$W/journeys.json" down "$W/app.sh stop" ) > "$W/logs/tokens-down-$2.txt" 2>&1; expect "invite submitted with the application down, $2" 0 "$?"; sleep 1
  expect "  the error record names the request" yes "$(tail -n +$((efrom + 1)) "$ERR" | grep '"method":"POST"' | grep -q '/admin/invite' && echo yes || echo no)"
  expect "  access or error log holds a secret value" "$3" "$( (( $(leaks "$LOG" "$from" "down-$2-access") + $(leaks "$ERR" "$efrom" "down-$2-error") > 0 )) && echo yes || echo no)"
}
design() {
  local d="$1" since_reload=0
  config > "$C/config.out"; [[ "$(grep -c ^FAIL "$C/config.out")" == 0 ]] || { cat "$C/config.out"; exit 1; }; pass=0; fail=0
  rm -f "$LOG"; "$W/app.sh" stop
  trap 'stop_caddy; "$W/app.sh" stop' EXIT
  if [[ "${2:-}" == both ]]; then
    start_caddy current; down "current configuration" yes
    "$W/app.sh" start "$d"; traffic "$d-current"
    echo "INFO current: log lines $(since | wc -l), holding a query value $(hits), in: $(fields)"
    expect "current configuration logs query values" yes "$( (( $(hits) > 0 )) && echo yes || echo no)"
    tokens "$d-current"; expect "current configuration logs secret values" yes "$( (( $(leaks "$LOG" "$from" "$d-current") > 0 )) && echo yes || echo no)"
    tokens_down "$d" current yes; "$W/app.sh" start "$d"
    echo '{"apps": {"http": {"servers": {"srv0": {"routes": 5}}}}}' > "$C/broken.json"
    expect "a broken configuration is refused" 1 "$(reload "$C/broken.json")"
    ready; expect "  and the running one still serves" 200 "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PROXY/beta")"
    expect "reload to the proposed configuration" 0 "$(reload "$C/new.iso.json")"
    since_reload=$(wc -l < "$ERR")
    "$W/app.sh" stop; "$W/app.sh" start "$d" # the code-attempt limiter lives in the process
  else start_caddy new; "$W/app.sh" start "$d"; fi
  traffic "$d-proposed"
  echo "INFO proposed: log lines $(since | wc -l), holding a query value $(hits), in: $(fields)"
  expect "proposed configuration logs no query value" 0 "$(hits)"
  expect "  and still logs path, method and status" yes "$(since | grep -c '"method":"GET".*"uri":"/seasons/2027/fixtures".*"status":' | grep -qv '^0$' && echo yes || echo no)"
  tokens "$d-proposed"; echo "INFO token pages: log lines $(since | wc -l)"
  expect "proposed configuration logs no secret value (access log)" 0 "$(leaks "$LOG" "$from" "$d-proposed")"
  expect "  nor on stderr" 0 "$(leaks "$ERR" "$since_reload" "$d-proposed-error")"
  expect "application log lines holding a secret value" 0 "$(node -e 'const f=require("fs"),s=JSON.parse(f.readFileSync(process.argv[1])).secrets;console.log(f.readFileSync(process.argv[2],"utf8").split("\n").filter(l=>s.some(x=>l.includes(x))).length)' "$W/journeys.json" "$W/logs/app.log")"
  expect "application log lines holding a query value or the code" 0 "$(grep -ciE "zqmark|club=(richmond|carlton)|$(cat "$W/code")" "$W/logs/app.log")"
  if [[ "${2:-}" == both ]]; then
    tokens_down "$d" proposed no
    "$W/app.sh" stop; sleep 1; down "proposed configuration" no
    expect "rollback reload" 0 "$(reload "$C/current.iso.json")"; down "rolled back" yes
  fi
}
case "${1:-}" in config) config; total config ;; design) design "${2:?}" "${3:-}"; total "design $2" ;; *) echo "usage: config | design <design> [both]" >&2; exit 2 ;; esac
