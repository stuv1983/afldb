#!/usr/bin/env bash
# deploy | ISSUE-388 P4 guarded credential reset of existing admin id 21
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P4 (copied 11 Dec 2026 from p3/tools/admin21-reset.sh, itself from the P2 tool; plan 9 "admin 21 sequence" and P2 12.6 items 1-7):
# resets the password and TOTP secret of auth_users.id 21 with the supported tool (tools/admin/create-admin.ts, which on an
# existing address rewrites password, secret and role super_admin, re-enables the row (disabled_at = NULL) and revokes its live
# sessions). Because that tool WOULD re-enable a disabled account and would CREATE an account for an address that does not
# exist, this wrapper refuses unless, immediately before, ALL of these hold:
#   1. a read-only census (admin21-census.cjs, by id) succeeds on afldb_dev and shows id 21 present, throwaway, DISABLED_AT NULL
#      (enabled), taken in this same invocation, so it is always the census immediately preceding the reset
#   2. a second read-only lookup (admin-sessions.cjs --expect-id 21, no --revoke) shows the assembled address IS id 21 and enabled
#   3. no secret file exists yet (nothing is overwritten)
# It never creates an account, never touches any id but 21, and never runs before the owner's reactivation, after the
# deactivation, or during S4a: it is run only as the `reset` phase of run.sh once the main session says the owner has acted.
# (The P4 E8 is DEV-only by owner ruling; the DEV-cluster reset is the `reset` phase of dev-deploy-host.sh. This loopback wrapper
# stays for an abort or a later loopback phase.)
# Secrets (password, TOTP secret, the tool's output) go to 0600 files in <workspace>/p4/secret and are never printed; the address
# is assembled at runtime and never printed or committed.
# Usage: bash admin21-reset.sh <cand-workspace> <kit-dir>
# Exit: 0 reset done; 4 REFUSED (nothing written); anything else: failed (secret files removed, census shown by the caller).
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="${1:?cand workspace}"; K="${2:?kit dir}"
case "$W" in /mnt/ssd/afldb-i388-p4-cand-*) ;; *) echo "REFUSE: workspace $W"; exit 4 ;; esac
case "$K" in /mnt/ssd/afldb-i388-p4-*) ;; *) echo "REFUSE: kit dir $K"; exit 4 ;; esac
AT='@'; DOM=example.invalid
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"   # the existing temporary admin, auth_users.id 21 (never created here)
S="$W/p4/secret"
# Reads {user:{id,disabled}} from a JSON census and prints enabled | disabled | other.
state_of() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const u=j.user||(j.before&&j.before.user);process.stdout.write(u&&u.id===21?(u.disabled===false?"enabled":"disabled"):"other")}catch{process.stdout.write("unreadable")}})'; }

echo "census before reset $(date -u +%FT%TZ)"
if ! CENSUS="$(node "$K/admin21-census.cjs" "$W/repo")"; then echo "REFUSE: the read-only census failed (id 21 absent, not the throwaway, or not afldb_dev); nothing written"; exit 4; fi
ST="$(printf '%s' "$CENSUS" | state_of)"
[ "$ST" = enabled ] || { echo "REFUSE: the census shows id 21 $ST (it must be enabled); nothing written"; exit 4; }
echo "census: id 21 enabled"

umask 077
install -d -m 700 "$S"
if [ -e "$S/admin.secret" ]; then echo "REFUSE: $S/admin.secret exists; nothing overwritten"; exit 4; fi
[ -s "$S/admin.email" ] || printf '%s\n' "$EMAIL" > "$S/admin.email"
if ! LOOKUP="$(node "$K/admin-sessions.cjs" "$W/repo" "$S/admin.email" --expect-id 21)"; then echo "REFUSE: the address does not resolve to id 21; nothing written"; exit 4; fi
[ "$(printf '%s' "$LOOKUP" | state_of)" = enabled ] || { echo "REFUSE: the address lookup does not show id 21 enabled; nothing written"; exit 4; }
echo "address resolves to id 21, enabled"

node -e 'process.stdout.write(require("crypto").randomBytes(24).toString("base64url"))' > "$S/admin.secret"
cd "$W/repo"
echo "reset start $(date -u +%FT%TZ)"
set +e
AFLDB_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_ADMIN_ROLE=super_admin \
  ./node_modules/.bin/tsx tools/admin/create-admin.ts "$(cat "$S/admin.email")" super_admin > "$S/admin-reset.out" 2>&1 < /dev/null
rc=$?
set -e
echo "reset end $(date -u +%FT%TZ) rc=$rc"
if [ "$rc" != 0 ]; then rm -f "$S/admin.secret" "$S/admin.totp"; echo "FAILED: tool exit $rc; password file removed (the tool's output stays in $S for diagnosis, 0600)"; exit 1; fi
grep -o 'Secret (to paste) : [A-Z2-7]*' "$S/admin-reset.out" | sed 's/.*: //' > "$S/admin.totp" || true
if [ ! -s "$S/admin.totp" ]; then rm -f "$S/admin.secret" "$S/admin.totp"; echo "FAILED: no TOTP secret in the tool output; password file removed"; exit 1; fi
chmod 600 "$S"/*
grep -c 'is ready' "$S/admin-reset.out" | sed 's/^/ready lines: /' || true
ls -l "$S" | awk 'NR>1 {print $1, $NF}'
echo "census after reset $(date -u +%FT%TZ)"
node "$K/admin21-census.cjs" "$W/repo" --expect after-reactivation
