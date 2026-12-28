#!/usr/bin/env bash
# AFLDB-ISSUE-430, cycle c1228: runs the printed blocks of both packets in a scratch root, without root and without touching a live file.
#   W=<workspace> CADDY="<caddy> [<caddy> ...]" rehearse-packets.sh <repository clone> <DEV live file> <production live file>
# Stand-ins: systemctl and runuser (write down what they were asked), and the owner options of install. `caddy validate` is real, on a copy
# with the scratch log folder and an unused upstream port, because a validation opens the log files and starts the health check.
set -uo pipefail
REPO="$1"; DEV="$2"; PROD="$3"; E="$(cd "$(dirname "$0")" && pwd)"; bad=0
REV="$(git -C "$REPO" rev-parse HEAD)"
is() { if [ "$2" = "$3" ]; then echo "PASS $1"; else echo "FAIL $1: expected [$2], got [$3]"; bad=1; fi; }
for host in dev prod; do
  case $host in dev) P=$E/PACKET-DEV.md; LIVE=$DEV; DIR=afldb-430;; prod) P=$E/PACKET-PRODUCTION.md; LIVE=$PROD; DIR=afldb-430-prod;; esac
  S=$W/packet-$host; rm -rf "$S"; mkdir -p "$S/root" "$S/etc/caddy" "$S/bin" "$S/log" "$S/xdg"; cp "$LIVE" "$S/etc/caddy/Caddyfile"
  printf '#!/bin/sh\necho "systemctl $*" >> "%s/calls"\n[ ! -e "%s/fail-reload" ]\n' "$S" "$S" > "$S/bin/systemctl"
  cat > "$S/bin/runuser" <<X
#!/bin/bash
echo "runuser \$*" >> "$S/calls"
f="\${@: -3:1}"; sed -e 's#/var/log/caddy/#$S/log/#' -e 's#127.0.0.1:3100#127.0.0.1:3919#' "\$f" > "$S/validate.copy"
for c in $CADDY; do XDG_DATA_HOME=$S/xdg XDG_CONFIG_HOME=$S/xdg "\$c" validate --config "$S/validate.copy" --adapter caddyfile 2>&1 | tee -a "$S/validated"; [ "\${PIPESTATUS[0]}" = 0 ] || exit 1; done
X
  chmod +x "$S/bin/"*
  block() { # the bash block under "## <n>."
    awk -v n="## $1." 'index($0,n)==1{s=1} s&&/^```$/{exit} s&&b{print} s&&/^```bash$/{b=1}' "$P" \
      | sed -e "s#PUT-THE-FULL-MERGED-COMMIT-SHA-HERE#$REV#" -e "s#https://github.com/stuv1983/afldb.git#$REPO#" -e "s#/root/#$S/root/#g" -e "s#/etc/caddy/#$S/etc/caddy/#g" -e 's# -o root -g root##'; }
  run() { block "$1" > "$S/block$1.sh"; PATH="$S/bin:$PATH" bash "$S/block$1.sh" > "$S/out$1" 2>&1; tail -1 "$S/out$1"; }
  live() { sha256sum < "$S/etc/caddy/Caddyfile" | cut -c1-12; }
  OLD=$(live); NEW=$(grep -m1 -E '^[0-9a-f]{64}  Caddyfile.new$' "$P" | cut -c1-12)
  is "$host install before validate stops" "$OLD" "$(run 3 > /dev/null; live)"
  is "$host 1 prepare" PREPARED "$(run 1)"
  is "$host 1 again stops" "STOP: $S/root/$DIR already exists" "$(run 1)"
  is "$host 3 without step 2 stops" "$OLD" "$(run 3 > /dev/null; live)"
  is "$host 2 validate" VALIDATED "$(run 2)"
  is "$host 2 real caddy validate" "$(wc -w <<< "$CADDY")" "$(grep -c '^Valid configuration$' "$S/validated")"
  is "$host live file unchanged before step 3" "$OLD" "$(live)"
  is "$host 3 install" "RELOADED $NEW" "$(run 3) $(live)"
  is "$host 3 again stops, file kept" "$NEW" "$(run 3 > /dev/null; live)"
  is "$host 5 rollback" "ROLLED-BACK $OLD" "$(run 5) $(live)"
  is "$host reloads" 2 "$(grep -c '^systemctl reload caddy$' "$S/calls")"
  run 2 > /dev/null; touch "$S/fail-reload"; is "$host failed reload does not say RELOADED" no "$(run 3 | grep -q RELOADED && echo yes || echo no)"
  rm "$S/fail-reload"; is "$host rollback after a failed reload" "ROLLED-BACK $OLD" "$(run 5) $(live)"
  echo '# someone else' >> "$S/etc/caddy/Caddyfile"; X=$(live); is "$host rollback refuses a foreign file" "STOP $X" "$(run 5 | cut -c1-4) $(live)"
  # The adapted configuration differs in logging and in the one header only. One file name for both: Caddy writes it into the configuration.
  for c in $CADDY; do for v in old new; do cp "$S/root/$DIR/Caddyfile.$v" "$S/Caddyfile"; "$c" adapt --config "$S/Caddyfile" --adapter caddyfile 2> /dev/null > "$S/$v.json"; done
    is "$host $("$c" version | cut -d' ' -f1): only logging and Referrer-Policy differ" "same" "$(node -e '
      const [a, b] = process.argv.slice(1).map((f) => JSON.parse(require("fs").readFileSync(f, "utf8")));
      const NAME = "Referrer-Policy"; let rules = 0;
      const clean = (o) => { delete o.logging; for (const s of Object.values(o.apps.http.servers)) delete s.logs; return walk(o); };
      const walk = (v) => { if (Array.isArray(v)) return v.map(walk).filter((x) => x !== null); if (!v || typeof v !== "object") return v;
        if (v.handler === "headers" && v.response) { const r = v.response; if (r.set && r.set[NAME]) { rules++; delete r.set[NAME]; if (!Object.keys(r.set).length) delete r.set; }
          if (r.require && r.require.headers && NAME in r.require.headers) { delete r.require; }
          if (Object.keys(r).length === 0) return null; }
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])); };
      const [x, y] = [clean(a), clean(b)].map((o) => JSON.stringify(o)); console.log(x === y && rules > 1 ? "same" : "DIFFERENT, rules " + rules);' "$S/old.json" "$S/new.json")"
  done
done
echo "RESULT $([ $bad = 0 ] && echo PASS || echo FAIL)"; exit $bad
