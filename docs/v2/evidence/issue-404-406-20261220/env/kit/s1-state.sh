#!/usr/bin/env bash
# W-ENV S1 read-only state probe (no writes anywhere except stdout)
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
LIVE=/home/arm/projects/afldb
RB=/home/arm/afldb-releases
REL=$RB/current
echo "== date"; date -u +%FT%TZ
echo "== release links"
echo "current  -> $(readlink "$RB/current")  ($(readlink -f "$RB/current"))"
echo "previous -> $(readlink "$RB/previous")  ($(readlink -f "$RB/previous"))"
echo "== releases dir"; ls -la --time-style=long-iso "$RB/releases"
echo "== current release.json"; cat "$(readlink -f "$REL")/release.json" 2>/dev/null; echo
echo "== previous release.json"; cat "$(readlink -f "$RB/previous")/release.json" 2>/dev/null; echo
echo "== BUILD_ID current"; tr -d '\r\n' < "$(readlink -f "$REL")/.next/standalone/.next/BUILD_ID"; echo
echo "== BUILD_ID previous"; tr -d '\r\n' < "$(readlink -f "$RB/previous")/.next/standalone/.next/BUILD_ID" 2>/dev/null; echo
echo "== live checkout"
echo "branch $(git -C "$LIVE" rev-parse --abbrev-ref HEAD) HEAD $(git -C "$LIVE" rev-parse HEAD)"
git -C "$LIVE" status --short | head -5
echo "== events.log tail"; tail -8 "$RB/events.log"
echo "== service"; systemctl show -p MainPID,ActiveState,SubState,ExecMainStartTimestamp afldb | tr '\n' ' '; echo
echo "== health"; curl -s -m 10 http://127.0.0.1:3100/api/health; echo
echo "== workers (8 probes, build/worker headers)"
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do curl -s -o /dev/null -m 10 -D - -H 'connection: close' http://127.0.0.1:3100/api/health | grep -iE '^x-afldb-(build|worker):' | tr -d '\r' | tr '\n' ' '; echo; done | sort | uniq -c
echo "== backups"
ls -la --time-style=long-iso /home/arm/backups
for d in /home/arm/backups/*; do
  echo "-- $d"; du -sh "$d" 2>/dev/null; ls -la --time-style=long-iso "$d" 2>/dev/null | head -20
done
