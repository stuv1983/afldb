#!/usr/bin/env bash
# Stream 406 (c24b): one synthetic super admin in the PRIVATE app DB afldb_v2_s406app_test only (cluster 55950).
# Credentials in 0600 files under A/admin-cred (never printed, never committed).
# usage: mk-admin.sh <synthetic address on the reserved .invalid domain> (not recorded here: the repository is public)
set -euo pipefail
addr="${1:?synthetic admin address (reserved .invalid domain)}"
case "$addr" in *.invalid) ;; *) echo "refusing: not a .invalid address" >&2; exit 2 ;; esac
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
A=/mnt/ssd/afldb-cycle-20261224b/406; C=$A/admin-cred
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=55950 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
umask 077; mkdir -p $C
[ -s $C/password ] || head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > $C/password
echo "$addr" > $C/email
export AFLDB_ADMIN_PASSWORD="$(cat $C/password)"
cd $A/base/src
node --import tsx tools/v2/isolated-pg.ts run afldb_v2_s406app_test -- node --import tsx tools/admin/create-admin.ts "$(cat $C/email)" super_admin > $C/create.out 2>&1
grep -o "Secret (to paste) : [A-Z2-7]*" $C/create.out | awk '{print $NF}' > $C/totp
rm -f $C/create.out
ls -l $C | awk '{print $1, $NF}'; [ -s $C/totp ] && echo "ADMIN READY (secret captured, not printed)"
