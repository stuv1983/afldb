'use strict';
// ISSUE-388 P1b: COUNT ONLY the nl_search_log rows tagged by this run (run_tag afldb-issue388-p1b). Deletion is NOT
// approved for P1b (launch brief 9 Dec 2026), so this script has no delete path. Read-only, owner role as in P1a
// (AFLDB_OWNER_DATABASE_URL from the workspace .env; never printed). Prints counts only.
// Usage: node search-log-count.cjs <workspace-repo>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const repo = process.argv[2];
const TAG = 'afldb-issue388-p1b';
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
    const [{ db }] = await sql`SELECT current_database() AS db`;
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${TAG}`;
    const [{ m }] = await sql`SELECT count(*)::int AS m FROM nl_search_log WHERE run_tag = 'afldb-issue388-p1a'`;
    console.log(JSON.stringify({ at: new Date().toISOString(), db, tag: TAG, count: n, p1aTagCount: m }));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
