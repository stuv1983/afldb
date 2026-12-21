#!/usr/bin/env bash
# ISSUE-350: read-only streamanator probe before preparing the restore workspace (21 Dec 2026).
{
exec </dev/null
set -u -o pipefail
export LC_ALL=C GIT_OPTIONAL_LOCKS=0
echo "host=$(hostname) user=$(id -un) now=$(date -u +%FT%TZ) local=$(TZ=Australia/Melbourne date '+%F %T %Z')"
echo "node22: $($HOME/.nvm/versions/node/v22.23.2/bin/node -v 2>&1)  npm: $($HOME/.nvm/versions/node/v22.23.2/bin/npm -v 2>&1)  system node: $(node -v 2>&1)"
ls $HOME/.nvm/versions/node/ 2>&1 | tr '\n' ' '; echo
for x in initdb pg_ctl postgres psql pg_restore; do [ -x /usr/lib/postgresql/16/bin/$x ] && echo "$x $(/usr/lib/postgresql/16/bin/$x --version 2>&1 | head -1)" || echo "$x MISSING"; done
df -h /mnt/ssd / | awk '!seen[$0]++'
echo "listening 5549x: $(ss -ltn | awk '{print $4}' | grep -E ':5549[0-9]$' | tr '\n' ' ')"
echo "/mnt/ssd entries:"; ls -la /mnt/ssd | sed 's/^/   /'
echo "afldb-i350* present: $(ls -d /mnt/ssd/afldb-i350* 2>/dev/null | tr '\n' ' ')"
V=/home/arm/projects/afldb/.venv/bin/python
[ -x "$V" ] && PYTHONDONTWRITEBYTECODE=1 "$V" -c 'import psycopg,sys;print("dev venv python", sys.version.split()[0], "psycopg", psycopg.__version__)' || echo "dev venv python/psycopg NOT usable"
echo "DEV checkout HEAD=$(git -C /home/arm/projects/afldb rev-parse HEAD 2>&1) lock=$(sha256sum /home/arm/projects/afldb/package-lock.json | cut -c1-16)"
echo "checkouts with R's package-lock (984b44221f8f...) and node_modules:"
for d in /home/arm/projects/afldb /mnt/ssd/*/ /mnt/ssd/*/cand /home/arm/*/; do
  [ -f "$d/package-lock.json" ] && [ -d "$d/node_modules" ] || continue
  h=$(sha256sum "$d/package-lock.json" | cut -c1-16); [ "$h" = 984b44221f8f72560 ] || [ "$h" = 984b44221f8f7256 ] && echo "   MATCH $d"
done
echo "git can reach origin: $(git -C /home/arm/projects/afldb remote get-url origin 2>&1 | sed -E 's#://[^@]*@#://#')"
echo "R present in DEV clone: $(git -C /home/arm/projects/afldb cat-file -t 7d92042fd11010eaa20966e2f49ae7a93e286568 2>&1)"
echo "settle-check.log: $(wc -l < /home/arm/afldb-ops/state/settle-check.log 2>&1) lines; last: $(tail -1 /home/arm/afldb-ops/state/settle-check.log 2>&1)"
echo "crontab -l (arm, values masked):"; crontab -l 2>/dev/null | grep -v -E '^[[:space:]]*(#|$)' | sed -E 's/([A-Za-z_]+)=[^ ]*/\1=<v>/g; s/^/   /'
echo "off-host pulled dumps (newest 3):"; ls -lt /home/arm/afldb-offhost 2>/dev/null | head -4 | sed 's/^/   /'; find / -maxdepth 4 -name 'afldb_prod-2026122*.dump' 2>/dev/null | head -5
echo "services: afldb=$(systemctl is-active afldb.service) pg=$(systemctl is-active postgresql@16-main.service)"
}
