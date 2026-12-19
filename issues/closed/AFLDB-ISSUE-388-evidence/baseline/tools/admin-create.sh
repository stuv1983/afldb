#!/usr/bin/env bash
# ISSUE-388 P1.0: create the ONE throwaway super_admin on afldb_dev with the supported tool.
# Usage: admin-create.sh <workspace-a> <email>
# Secrets stay in 0600 files inside <workspace-a>/p10; nothing secret is printed.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="$1"; EMAIL="$2"
P="$W/p10"
umask 077
test ! -e "$P/admin.secret"
node -e 'process.stdout.write(require("crypto").randomBytes(24).toString("base64url"))' > "$P/admin.secret"
echo "$EMAIL" > "$P/admin.email"
cd "$W/repo"
echo "create start $(date -u +%FT%TZ)"
AFLDB_ADMIN_PASSWORD="$(cat "$P/admin.secret")" AFLDB_ADMIN_ROLE=super_admin \
  npx tsx tools/admin/create-admin.ts "$EMAIL" super_admin > "$P/admin-create.out" 2>&1 < /dev/null
rc=$?
echo "create end $(date -u +%FT%TZ) rc=$rc"
grep -o 'Secret (to paste) : [A-Z2-7]*' "$P/admin-create.out" | sed 's/.*: //' > "$P/admin.totp"
test -s "$P/admin.totp"
grep -c 'is ready' "$P/admin-create.out" | sed 's/^/ready lines: /'
ls -l "$P" | awk '{print $1, $NF}'
