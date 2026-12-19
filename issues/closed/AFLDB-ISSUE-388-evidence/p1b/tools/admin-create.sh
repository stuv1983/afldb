#!/usr/bin/env bash
# ISSUE-388 P1b (copied from p1a): reset password and TOTP of the EXISTING throwaway super_admin (auth_users.id 21) with
# the supported tool, which resets an existing account (P1a DEV-deploy addendum). Originally (owner-approved 8 Dec 2026;
# the account is KEPT afterwards, only its sessions are revoked; see admin-sessions.cjs).
# Usage: bash admin-create.sh <cand-workspace> <email>
# Secrets stay in 0600 files inside <workspace>/p1b/secret; nothing secret is printed.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="$1"; EMAIL="$2"
case "$EMAIL" in *@example.invalid) ;; *) echo "REFUSE: address must be at example.invalid"; exit 4;; esac
S="$W/p1b/secret"
umask 077
mkdir -p "$S"
test ! -e "$S/admin.secret"
node -e 'process.stdout.write(require("crypto").randomBytes(24).toString("base64url"))' > "$S/admin.secret"
printf '%s\n' "$EMAIL" > "$S/admin.email"
cd "$W/repo"
echo "create start $(date -u +%FT%TZ)"
set +e
AFLDB_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_ADMIN_ROLE=super_admin \
  npx tsx tools/admin/create-admin.ts "$EMAIL" super_admin > "$S/admin-create.out" 2>&1 < /dev/null
rc=$?
set -e
echo "create end $(date -u +%FT%TZ) rc=$rc"
grep -o 'Secret (to paste) : [A-Z2-7]*' "$S/admin-create.out" | sed 's/.*: //' > "$S/admin.totp"
test -s "$S/admin.totp"
grep -c 'is ready' "$S/admin-create.out" | sed 's/^/ready lines: /'
ls -l "$S" | awk 'NR>1 {print $1, $NF}'
