#!/usr/bin/env bash
# Stream O: one synthetic super admin in the PRIVATE app DB afldb_v2_oapp_test only (cluster 55760). Credentials in 0600 files.
set -euo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
O=/mnt/ssd/afldb-cycle-20261223/O; A=$O/admin-cred
export AFLDB_V2_PG_ROOT=$O/pg AFLDB_V2_PG_PORT=55760 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
umask 077; mkdir -p $A
[ -s $A/password ] || head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > $A/password
echo "probe-o-cycle@example.invalid" > $A/email
export AFLDB_ADMIN_PASSWORD="$(cat $A/password)"
cd $O/base/src
node --import tsx tools/v2/isolated-pg.ts run afldb_v2_oapp_test -- node --import tsx tools/admin/create-admin.ts "$(cat $A/email)" super_admin > $A/create.out 2>&1
grep -o "Secret (to paste) : [A-Z2-7]*" $A/create.out | awk '{print $NF}' > $A/totp
rm -f $A/create.out
ls -l $A | awk '{print $1, $NF}'; [ -s $A/totp ] && echo "ADMIN READY (secret captured, not printed)"
