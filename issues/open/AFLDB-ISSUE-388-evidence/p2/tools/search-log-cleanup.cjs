// deploy | Deletes exactly the P2 tagged nl_search_log rows on afldb_dev in one verified transaction
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P2 (owner item 6, 11 Dec 2026): count, and (with --delete <expected>) delete, exactly the nl_search_log rows
// tagged afldb-issue388-p2 (the P1b tool, p1b/tools/search-log-cleanup.cjs, with the tag changed). One transaction that
// asserts current_database() = 'afldb_dev', counts the tagged rows first and refuses unless that count equals the
// expected number, deletes, and refuses unless the deleted count equals it too; otherwise it rolls back and deletes
// nothing. Owner role (AFLDB_OWNER_DATABASE_URL from the workspace .env copy), as the P1.0, P1a and P1b cleanups.
// Prints counts only; never a DSN.
// Usage: node search-log-cleanup.cjs <workspace-repo> afldb-issue388-p2 [--delete <expected>]
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const repo = process.argv[2];
const tag = process.argv[3];
const di = process.argv.indexOf('--delete');
const expected = di > 0 ? Number(process.argv[di + 1]) : null;
if (tag !== 'afldb-issue388-p2') throw new Error('refuse: unexpected run tag');
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const count = async (q) => (await q`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${tag}`)[0].n;
    const before = await count(sql);
    let deleted = null;
    let inTx = null;
    if (expected !== null) {
      if (!Number.isInteger(expected) || expected < 1) throw new Error('refuse: --delete needs a positive integer');
      [inTx, deleted] = await sql.begin(async (tx) => {
        const [{ db }] = await tx`SELECT current_database() AS db`;
        if (db !== 'afldb_dev') throw new Error(`abort: database is ${db}`);
        const n = await count(tx);
        if (n !== expected) throw new Error(`abort: ${n} tagged rows, expected ${expected}; nothing deleted`);
        const rows = await tx`DELETE FROM nl_search_log WHERE run_tag = ${tag} RETURNING 1`;
        if (rows.length !== expected) throw new Error(`abort: would delete ${rows.length}, expected ${expected}; rolled back`);
        return [n, rows.length];
      });
    }
    const after = await count(sql);
    console.log(JSON.stringify({ at: new Date().toISOString(), tag, before, expected, countInTransaction: inTx, deleted, after }));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
