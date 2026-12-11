// deploy | ISSUE-388 P4 read-only count of tagged nl_search_log rows on afldb_dev
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 (copied 11 Dec 2026 from p3/tools/search-log-count.cjs): COUNT ONLY the nl_search_log rows tagged by this run (run_tag
// afldb-issue388-p4). No P4 pass uses /search, so the expected count is 0; the phase still records it before and after the run.
// Deletion is a separate tool (search-log-cleanup.cjs) and needs the owner's approval of the exact count. This script has no
// delete path: the session is set read-only and every statement is a SELECT.
// Read-only, owner role (AFLDB_OWNER_DATABASE_URL from the workspace .env; never printed). Asserts afldb_dev. Prints counts only.
// Usage: node search-log-count.cjs <workspace-repo> [<since-iso>] [--also <tag>[,<tag>...]]
//   <since-iso>  (DEV cluster run): also counts ALL rows with at >= since, any tag (the DEV service does not accept run
//                tags, so a /search render there is logged untagged).
//   --also       counts earlier phases' tags for context, listed by the caller (no tag of another phase is named here).
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const repo = process.argv[2];
const TAG = 'afldb-issue388-p4';
const ai = process.argv.indexOf('--also');
const ALSO = ai > 0 ? String(process.argv[ai + 1] || '').split(',').map((s) => s.trim()).filter(Boolean) : [];
const SINCE = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : null;
if (ALSO.some((t) => !/^afldb-issue388-[a-z0-9]+$/.test(t))) throw new Error('refuse: --also takes afldb-issue388-<phase> tags only');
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
    const others = {};
    for (const t of ALSO) others[t] = (await sql`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${t}`)[0].n;
    const since = SINCE ? (await sql`SELECT count(*)::int AS s FROM nl_search_log WHERE at >= ${SINCE}::timestamptz`)[0].s : null;
    console.log(JSON.stringify({ at: new Date().toISOString(), db, tag: TAG, count: n, otherTagCounts: others, since: SINCE, sinceCount: since }));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
