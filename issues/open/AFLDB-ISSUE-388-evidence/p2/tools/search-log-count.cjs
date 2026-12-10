// deploy | ISSUE-388 P2 read-only count of the nl_search_log rows tagged afldb-issue388-p2 on afldb_dev
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P2 (adapted 10 Dec 2026 from p1b): COUNT ONLY the nl_search_log rows tagged by this run (run_tag afldb-issue388-p2;
// the E4 journeys and the CA 390 Enter-submit write them). Deletion is NOT approved for P2 (the 6a-5 pattern needs a separate
// owner approval), so this script has no delete path: the session is set read-only and every statement is a SELECT.
// Read-only, owner role as in P1a (AFLDB_OWNER_DATABASE_URL from the workspace .env; never printed). Asserts afldb_dev.
// Prints counts only. The earlier phases' tags are counted for context.
// Usage: node search-log-count.cjs <workspace-repo> [<since-iso>]
//   <since-iso> (DEV cluster run, 11 Dec 2026): also counts ALL rows with at >= since, any tag (the DEV service does not
//   accept run tags, so a /search render there is logged untagged).
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const repo = process.argv[2];
const TAG = 'afldb-issue388-p2';
const SINCE = process.argv[3] || null;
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
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${TAG}`;
    const [{ m }] = await sql`SELECT count(*)::int AS m FROM nl_search_log WHERE run_tag = 'afldb-issue388-p1a'`;
    const [{ k }] = await sql`SELECT count(*)::int AS k FROM nl_search_log WHERE run_tag = 'afldb-issue388-p1b'`;
    const since = SINCE ? (await sql`SELECT count(*)::int AS s FROM nl_search_log WHERE at >= ${SINCE}::timestamptz`)[0].s : null;
    console.log(JSON.stringify({ at: new Date().toISOString(), db, tag: TAG, count: n, p1aTagCount: m, p1bTagCount: k, since: SINCE, sinceCount: since }));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
