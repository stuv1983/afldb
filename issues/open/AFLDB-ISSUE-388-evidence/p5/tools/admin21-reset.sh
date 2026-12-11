#!/usr/bin/env bash
# deploy | ISSUE-388 P5 guarded credential reset of existing admin id 21
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/admin21-reset.sh; plan 9 "admin 21 sequence", P2 12.6 items 1-7, amendment 15.9, R11-388-02):
# resets the password and TOTP secret of auth_users.id 21 with the supported tool (tools/admin/create-admin.ts, which on an existing address
# rewrites password, secret and role, re-enables the row (disabled_at = NULL) and revokes its live sessions). Because that tool WOULD
# re-enable a disabled account, WOULD set whatever role it is given and would CREATE an account for an address that does not exist, this
# wrapper refuses, IN THE SAME INVOCATION and immediately before the reset, unless ALL of these hold:
#   1. the read-only census (admin21-census.cjs --expect before-reset, by id) reads afldb_dev, the throwaway example.invalid address, ENABLED,
#      0 active sessions, role EXACTLY super_admin and must_change_password FALSE
#   2. a second read-only lookup (admin-sessions.cjs --expect-id 21, no --revoke) shows the assembled address resolves to id 21 and is enabled
#   3. no secret file exists yet (nothing is overwritten)
# The role is always passed to the tool EXPLICITLY (argument and AFLDB_ADMIN_ROLE) as super_admin. AFTER the reset a second census asserts that
# the role, the enabled state and the auth_users count are UNCHANGED from the first (the count was 5 on 12 Dec 2026); a mismatch fails the run
# and the caller runs `abort`. It never creates an account, never touches any id but 21, and never runs before the owner's reactivation, after
# the deactivation, or during S4a.
# Secrets (password, TOTP secret, the tool's output) go to 0600 files in <workspace>/p5/secret and are never printed; the address is assembled
# at runtime and never printed or committed. The `shred` phase of run.sh removes them from EVERY P5 workspace that held one and proves them absent.
# Usage: bash admin21-reset.sh <cand-workspace> <kit-dir>
# Exit: 0 reset done; 4 REFUSED (nothing written); anything else: failed (secret files removed, census shown by the caller).
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="${1:?cand workspace}"; K="${2:?kit dir}"
case "$W" in /mnt/ssd/afldb-i388-p5-cand-*) ;; *) echo "REFUSE: workspace $W"; exit 4 ;; esac
case "$K" in /mnt/ssd/afldb-i388-p5-*) ;; *) echo "REFUSE: kit dir $K"; exit 4 ;; esac
AT='@'; DOM=example.invalid
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"   # the existing temporary admin, auth_users.id 21 (never created here)
S="$W/p5/secret"
# Reads {user:{id,disabled}} from a JSON census and prints enabled | disabled | other.
state_of() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const u=j.user||(j.before&&j.before.user);process.stdout.write(u&&u.id===21?(u.disabled===false?"enabled":"disabled"):"other")}catch{process.stdout.write("unreadable")}})'; }

umask 077
install -d -m 700 "$S"
echo "census before reset $(date -u +%FT%TZ)"
if ! node "$K/admin21-census.cjs" "$W/repo" --expect before-reset > "$S/census-before.json" 2> "$S/census-before.err"; then
  echo "REFUSE: the read-only census failed or a guard did not hold (afldb_dev, throwaway, enabled, 0 active sessions, role exactly super_admin, must_change_password false); nothing written"
  node -e 'try{const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log("guards: "+JSON.stringify(j.verdict&&j.verdict.guards))}catch{console.log("census unreadable: "+require("fs").readFileSync(process.argv[2],"utf8").trim().slice(0,200))}' "$S/census-before.json" "$S/census-before.err"
  rm -f "$S/census-before.json" "$S/census-before.err"; exit 4
fi
rm -f "$S/census-before.err"
[ "$(state_of < "$S/census-before.json")" = enabled ] || { echo "REFUSE: the census does not show id 21 enabled; nothing written"; rm -f "$S/census-before.json"; exit 4; }
echo "census: id 21 enabled, role super_admin, must_change_password false, 0 active sessions, auth_users $(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).authUsers' "$S/census-before.json")"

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
if ! node "$K/admin21-census.cjs" "$W/repo" --expect after-reset --baseline "$S/census-before.json"; then
  rm -f "$S/admin.secret" "$S/admin.totp"
  echo "FAILED: after the reset the role, the enabled state or the auth_users count differs from the census taken before it; password and TOTP files removed; run abort and tell the owner"; exit 1
fi
echo "after the reset: role, enabled state and auth_users count unchanged"
