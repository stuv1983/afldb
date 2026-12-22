// GAP-029 restore assembly (AFLDB-ISSUE-351, migration 119): writes the restored database's migration ledger as `name<TAB>checksum` lines in
// COLLATE "C" order, the exact format of the capture's ledger-before.tsv, so restore-assemble-host.sh can compare the two byte for byte.
// Read-only session; only inside the guarded isolated launcher.  Usage (via isolated-pg run <db> --): node ledger-probe.mjs <expected-db> <new-out-file>
import { writeFileSync } from 'node:fs';
import postgres from 'postgres';

const [expectedDb, out] = process.argv.slice(2);
if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('Isolated launcher required');
if (!expectedDb || !out) throw new Error('usage: ledger-probe.mjs <expected-db> <new-out-file>');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {}, connect_timeout: 5, connection: { default_transaction_read_only: true } });
try {
  const [{ db }] = await sql`SELECT current_database() AS db`;
  if (db !== expectedDb) throw new Error(`connected to ${db}, not ${expectedDb}`);
  const rows = await sql`SELECT name, checksum FROM afldb_meta.schema_migrations ORDER BY name COLLATE "C"`;
  writeFileSync(out, rows.map((r) => `${r.name}\t${r.checksum}\n`).join(''), { flag: 'wx', mode: 0o600 });
  console.log(`restored ledger: ${rows.length} rows written`);
} finally {
  await sql.end({ timeout: 2 });
}
