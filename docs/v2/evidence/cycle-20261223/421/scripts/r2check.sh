# Stream P, review RP round 2 R2-LOW-1: run the docs §3 block verbatim against a FAKE psql (no database), prove the
# password is absent from argv and present only as PGPASSWORD; then the DB-free doc tests at the checked-out head.
set -uo pipefail
P=/mnt/ssd/afldb-cycle-20261223/P; E=$P/evidence-r3; O=$E/r2-doc.txt
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
W=$(mktemp -d $P/r2fake.XXXX); mkdir $W/bin
cat > $W/bin/psql <<'F'
#!/bin/bash
pw='s3cr/t'; argv="$*"
echo "fake psql argv: $argv"
case "$argv" in *"$pw"*|*s3cr*) echo "ARGV CONTAINS PASSWORD: FAIL";; *) echo "argv has no password: PASS";; esac
[ "${PGPASSWORD-}" = "$pw" ] && echo "PGPASSWORD decoded and exported: PASS" || echo "PGPASSWORD wrong: FAIL"
echo "PGOPTIONS=${PGOPTIONS-}"
sql=$(cat); echo "stdin first line: $(printf '%s\n' "$sql" | head -1); last: $(printf '%s\n' "$sql" | tail -1); lines $(printf '%s\n' "$sql" | wc -l)"
F
chmod 700 $W/bin/psql
printf 'AFLDB_BACKUP_DATABASE_URL=postgresql://afldb_backup:s3cr%%2Ft@127.0.0.1:5432/afldb_prod\n' > $W/.env; chmod 600 $W/.env
cd $W
{ echo "== r2 doc check $(date -u +%FT%TZ) head $(git -C $P/src rev-parse HEAD) node $(node -v)"
  PATH=$W/bin:$PATH bash $P/scripts/r2-runbook-block.sh; echo "block rc=$?"
  echo "parent shell PGPASSWORD set? ${PGPASSWORD+yes}${PGPASSWORD-no}"; } >> $O 2>&1
cd $P/src; rm -rf $W
node node_modules/vitest/vitest.mjs run tests/db-promotion-check.test.ts tests/current-season-import.test.ts \
  tests/data-overrides-source-contract.test.ts tests/issue246-retire-issue109-fixture.test.ts \
  --reporter=default --reporter=json --outputFile=$E/reports/r2-doc-tests.json > $E/logs/r2-doc-tests.log 2>&1
echo "doc tests rc=$?" >> $O
sed "s/\x1b\[[0-9;]*m//g" $E/logs/r2-doc-tests.log | grep -E "Test Files|Tests " >> $O
echo "== r2 done $(date -u +%FT%TZ)" >> $O
