// deploy | ISSUE-388 P1a DEV read-only stored design and search-log row counts
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P1a DEV deploy (9 Dec 2026): READ-ONLY reads on afldb_dev, each in a READ ONLY transaction that asserts
// current_database() = 'afldb_dev'. Prints JSON only; never a DSN or a secret.
//   node dev-db-read.cjs <repo-with-.env> design
//       site_settings 'site.frontend_design' (value, updated_at, updated_by), application role (DATABASE_URL).
//   node dev-db-read.cjs <repo-with-.env> search <run-tag> <since-iso>
//       nl_search_log: rows with run_tag = <run-tag>, and all rows with at >= <since-iso> (owner role, as the P1a count).
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const [repo, mode, ...rest] = process.argv.slice(2);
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

async function readOnly(dsn, fn) {
  const sql = postgres(dsn, { max: 1, onnotice: () => {} });
  try {
    return await sql.begin('read only', async (tx) => {
      const [{ db }] = await tx`SELECT current_database() AS db`;
      if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
      return { db, ...(await fn(tx)) };
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  let out;
  if (mode === 'design') {
    out = await readOnly(env.DATABASE_URL, async (tx) => {
      const rows = await tx`SELECT value, updated_at, updated_by FROM site_settings WHERE key = 'site.frontend_design'`;
      return { key: 'site.frontend_design', present: rows.length === 1, value: rows[0]?.value ?? null,
        updatedAt: rows[0]?.updated_at ?? null, updatedBy: rows[0]?.updated_by ?? null };
    });
  } else if (mode === 'search') {
    const [tag, since] = rest;
    if (tag !== 'afldb-issue388-p1a-dev') throw new Error('refuse: unexpected run tag');
    if (!Number.isFinite(Date.parse(since))) throw new Error('refuse: <since-iso> is not a timestamp');
    out = await readOnly(env.AFLDB_OWNER_DATABASE_URL, async (tx) => {
      const [a] = await tx`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${tag}`;
      const [b] = await tx`SELECT count(*)::int AS n FROM nl_search_log WHERE at >= ${since}::timestamptz`;
      return { tag, tagged: a.n, since, allRowsSince: b.n };
    });
  } else {
    throw new Error('usage: dev-db-read.cjs <repo> design | search <tag> <since-iso>');
  }
  console.log(JSON.stringify({ at: new Date().toISOString(), mode, ...out }, null, 2));
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
